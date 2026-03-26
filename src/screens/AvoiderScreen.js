import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, Alert, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GhostToggle } from '../components/GhostToggle';
import { StatusBadge } from '../components/StatusBadge';
import { BountyCard } from '../components/BountyCard';
import { useAuth } from '../hooks/useAuth';
import { useLocation } from '../hooks/useLocation';
import { useProximity } from '../hooks/useProximity';
import { supabase } from '../lib/supabase';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';

export function AvoiderScreen() {
  const { user, profile, refreshProfile } = useAuth();
  const [ghostMode, setGhostMode] = useState(false);
  const [targetPhone, setTargetPhone] = useState('');
  const [myBounties, setMyBounties] = useState([]);
  const [activeBounty, setActiveBounty] = useState(null);
  const [loading, setLoading] = useState(false);

  const { location, startWatching, stopWatching } = useLocation(ghostMode ? user?.id : null);
  const { status, distance } = useProximity(
    user?.id,
    activeBounty?.avoidee_id ?? null,
    location,
    () => {
      // Safety guard fired — avoidee stopped tracking, deactivate ghost mode
      setGhostMode(false);
    }
  );

  useEffect(() => {
    if (!user) return;
    fetchMyBounties();

    // Subscribe to realtime bounty changes — fires when avoidee goes Visible
    // and avoidee_id gets set on the bounty row
    const channel = supabase
      .channel(`bounties:avoider:${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'bounties', filter: `avoider_id=eq.${user.id}` },
        () => { fetchMyBounties(); }
      )
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [user]);

  useEffect(() => {
    if (ghostMode) startWatching();
    else stopWatching();
  }, [ghostMode]);

  async function fetchMyBounties() {
    const { data } = await supabase
      .from('bounties')
      .select('*')
      .eq('avoider_id', user.id)
      .order('created_at', { ascending: false });
    setMyBounties(data ?? []);
    // Find first active bounty for proximity tracking
    const active = (data ?? []).find(b => b.status === 'active');
    setActiveBounty(active ?? null);
  }

  async function payBounty() {
    // Strip spaces so "+91 9876543210" matches "+919876543210" in DB
    const cleaned = targetPhone.trim().replace(/\s+/g, '');
    if (!cleaned.startsWith('+') || cleaned.length < 10) {
      Alert.alert('Invalid number', 'Use international format, e.g. +91 9876543210');
      return;
    }
    if ((profile?.credits ?? 0) < 10) {
      Alert.alert('Not enough credits', 'You need at least 10 credits to place a bounty.');
      return;
    }
    setLoading(true);
    try {
      // Deduct credits from avoider
      const { error: creditErr } = await supabase
        .from('profiles')
        .update({ credits: (profile.credits ?? 0) - 10 })
        .eq('id', user.id);
      if (creditErr) throw creditErr;

      // Create bounty row
      const { error: bountyErr } = await supabase.from('bounties').insert({
        avoider_id: user.id,
        avoidee_phone: cleaned,
        amount: 10,
        status: 'pending',
      });
      if (bountyErr) throw bountyErr;

      // Notify target via Edge Function (push if registered, SMS if not)
      const SUPABASE_URL = 'https://gzsvrshvjudtyvtprilm.supabase.co';
      const SUPABASE_ANON_KEY = 'sb_publishable_yytubVvxaUHamYN_rUB4Ug_bsDvwbaB';
      const notifyRes = await fetch(`${SUPABASE_URL}/functions/v1/notify-target`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
          'apikey': SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({ targetPhone: cleaned }),
      });
      const notifyData = await notifyRes.json().catch(() => ({}));
      const channel = notifyData.channel ?? 'none';

      setTargetPhone('');
      await refreshProfile();
      await fetchMyBounties();

      if (channel === 'sms') {
        Alert.alert('👻 Bounty Set!', 'They don\'t have the app yet — an SMS invite has been sent anonymously.');
      } else if (channel === 'push') {
        Alert.alert('👻 Bounty Set!', 'Target notified! They\'ll get a ping to go Visible.');
      } else {
        Alert.alert('👻 Bounty Set!', 'Bounty placed! If they don\'t have the app, share the download link with them.');
      }

      setGhostMode(true);
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
    }
  }

  const creditsColor = (profile?.credits ?? 0) >= 10 ? colors.gold : colors.warning;

  return (
    <LinearGradient colors={[colors.bg, '#0A0A14']} style={styles.flex}>
      <SafeAreaView style={styles.flex}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex}>
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

            {/* Header */}
            <View style={styles.header}>
              <View>
                <Text style={styles.screenTitle}>Ghost Mode</Text>
                <Text style={styles.screenSub}>Pay to stay away. Stay safe.</Text>
              </View>
              <View style={styles.creditsPill}>
                <Text style={styles.creditsEmoji}>💰</Text>
                <Text style={[styles.creditsNum, { color: creditsColor }]}>{profile?.credits ?? 0}</Text>
              </View>
            </View>

            {/* Ghost Mode Toggle */}
            <View style={[styles.card, ghostMode && styles.cardActive]}>
              <View style={styles.toggleRow}>
                <View>
                  <Text style={styles.toggleTitle}>Ghost Mode</Text>
                  <Text style={styles.toggleSub}>
                    {ghostMode ? 'You are hidden. Tracking active.' : 'Disabled. You\'re visible.'}
                  </Text>
                </View>
                <GhostToggle value={ghostMode} onValueChange={setGhostMode} size="large" />
              </View>

              {ghostMode && (
                <View style={{ marginTop: 16 }}>
                  <StatusBadge status={status} distance={distance} />
                </View>
              )}
            </View>

            {/* Set Bounty */}
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>💀 Set a Bounty</Text>
              <Text style={styles.sectionSub}>Enter the target's phone number. Costs 10 credits.</Text>
              <View style={styles.inputRow}>
                <View style={styles.inputWrap}>
                  <TextInput
                    style={styles.input}
                    value={targetPhone}
                    onChangeText={setTargetPhone}
                    placeholder="+91 9876543210"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="phone-pad"
                  />
                </View>
                <TouchableOpacity
                  style={[styles.payBtn, loading && styles.payBtnDisabled]}
                  onPress={payBounty}
                  disabled={loading}
                  activeOpacity={0.8}
                >
                  <LinearGradient colors={['#8B5CF6', '#6D28D9']} style={styles.payBtnGrad}>
                    {loading
                      ? <ActivityIndicator color="#fff" size="small" />
                      : <Text style={styles.payBtnText}>PAY 10</Text>
                    }
                  </LinearGradient>
                </TouchableOpacity>
              </View>
              <Text style={styles.anonymityNote}>
                🔒 The target never sees your identity. Ever.
              </Text>
            </View>

            {/* Active Bounties */}
            {myBounties.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionHeader}>Your Bounties</Text>
                {myBounties.map(b => <BountyCard key={b.id} bounty={b} isAvoider />)}
              </View>
            )}

          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { padding: 20, paddingBottom: 40 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  screenTitle: { ...typography.h2, color: colors.textPrimary },
  screenSub: { ...typography.body, color: colors.textSecondary, marginTop: 2 },
  creditsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.goldDim,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 5,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.3)',
  },
  creditsEmoji: { fontSize: 14 },
  creditsNum: { ...typography.bodyMedium, fontFamily: 'SpaceGrotesk_700Bold', fontSize: 16 },
  card: {
    backgroundColor: colors.bgCard,
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardActive: {
    borderColor: colors.purpleBorder,
    backgroundColor: 'rgba(139,92,246,0.07)',
  },
  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  toggleTitle: { ...typography.h3, color: colors.textPrimary },
  toggleSub: { ...typography.caption, color: colors.textSecondary, marginTop: 3 },
  sectionTitle: { ...typography.h3, color: colors.textPrimary, marginBottom: 4 },
  sectionSub: { ...typography.body, color: colors.textSecondary, marginBottom: 16 },
  inputRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  inputWrap: {
    flex: 1,
    backgroundColor: colors.bgElevated,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingHorizontal: 14,
    justifyContent: 'center',
    height: 48,
  },
  input: { ...typography.body, color: colors.textPrimary },
  payBtn: { borderRadius: 12, overflow: 'hidden' },
  payBtnDisabled: { opacity: 0.6 },
  payBtnGrad: {
    paddingHorizontal: 18,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  payBtnText: { ...typography.label, color: '#fff', fontSize: 12 },
  anonymityNote: { ...typography.caption, color: colors.textMuted },
  section: { marginTop: 4 },
  sectionHeader: {
    ...typography.label,
    color: colors.textSecondary,
    marginBottom: 12,
    fontSize: 11,
  },
});
