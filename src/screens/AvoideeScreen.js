import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  Alert, TouchableOpacity,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { GhostToggle } from '../components/GhostToggle';
import { BountyCard } from '../components/BountyCard';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../hooks/useAuth';
import { supabase } from '../lib/supabase';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';

export function AvoideeScreen() {
  const { user, profile, refreshProfile } = useAuth();
  const [visible, setVisible] = useState(false);
  const [bounties, setBounties] = useState([]);
  const [earnings, setEarnings] = useState(0);
  const [toggling, setToggling] = useState(false);
  const locationWatchRef = useRef(null);

  useEffect(() => {
    if (user) fetchBounties();
    // Cleanup location watcher on unmount
    return () => stopLocationWatch();
  }, [user]);

  async function fetchBounties() {
    if (!profile?.phone) return;
    const { data } = await supabase
      .from('bounties')
      .select('*')
      .eq('avoidee_phone', profile.phone)
      .order('created_at', { ascending: false });
    setBounties(data ?? []);
    const totalEarnable = (data ?? [])
      .filter(b => b.status === 'active')
      .reduce((sum, b) => sum + (b.amount - 2), 0);
    setEarnings(totalEarnable);
  }

  async function startLocationWatch() {
    if (locationWatchRef.current) return;
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      throw new Error('Location permission not granted. Please allow location access.');
    }
    locationWatchRef.current = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.Balanced,
        distanceInterval: 20,   // update every 20 meters moved
        timeInterval: 15000,    // or every 15 seconds
      },
      async (loc) => {
        if (!user?.id) return;
        await supabase.from('locations').upsert(
          {
            user_id: user.id,
            lat: loc.coords.latitude,
            lng: loc.coords.longitude,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id' }
        );
      }
    );
  }

  function stopLocationWatch() {
    if (locationWatchRef.current) {
      locationWatchRef.current.remove();
      locationWatchRef.current = null;
    }
  }

  async function toggleVisible(newValue) {
    setToggling(true);
    try {
      if (newValue) {
        // Start foreground location tracking (works in Expo Go + production)
        await startLocationWatch();

        // Mark pending bounties as active, link avoidee_id, and credit immediately
        const pendingBounties = bounties.filter(b => b.status === 'pending');
        let totalCredits = 0;
        for (const b of pendingBounties) {
          await supabase
            .from('bounties')
            .update({ status: 'active', avoidee_id: user.id })
            .eq('id', b.id);
          totalCredits += (b.amount - 2); // 10 paid - 2 platform fee = 8 to earner
        }

        // Credit immediately on acceptance
        if (totalCredits > 0) {
          await supabase
            .from('profiles')
            .update({ credits: (profile.credits ?? 0) + totalCredits })
            .eq('id', user.id);
          await refreshProfile();
        }

        setVisible(true);
        await fetchBounties();
        Alert.alert(
          '👻 You are now Visible',
          `+${totalCredits} credits added! Keep the app open to stay earning.`
        );
      } else {
        // Stop location tracking + clean up
        stopLocationWatch();
        await supabase.from('locations').delete().eq('user_id', user.id);

        // Mark active bounties as expired
        const activeBounties = bounties.filter(b => b.status === 'active');
        for (const b of activeBounties) {
          await supabase.from('bounties').update({ status: 'expired' }).eq('id', b.id);
        }
        setVisible(false);
        await fetchBounties();
      }
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setToggling(false);
    }
  }


  const pendingCount = bounties.filter(b => b.status === 'pending').length;
  const activeCount = bounties.filter(b => b.status === 'active').length;

  return (
    <LinearGradient colors={[colors.bg, '#0A0A14']} style={styles.flex}>
      <SafeAreaView style={styles.flex}>
        <ScrollView contentContainerStyle={styles.scroll}>

          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.screenTitle}>Passive Income</Text>
              <Text style={styles.screenSub}>People are avoiding you. Get paid.</Text>
            </View>
            <View style={styles.creditsPill}>
              <Text style={styles.creditsEmoji}>💰</Text>
              <Text style={styles.creditsNum}>{profile?.credits ?? 0}</Text>
            </View>
          </View>

          {/* Earn Banner */}
          {pendingCount > 0 && !visible && (
            <TouchableOpacity style={styles.earnBanner} onPress={() => toggleVisible(true)} activeOpacity={0.85}>
              <LinearGradient colors={['#22C55E22', '#22C55E11']} style={styles.earnGrad}>
                <Text style={styles.earnEmoji}>💸</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.earnTitle}>{pendingCount} bounty{pendingCount > 1 ? 'ies' : ''} waiting!</Text>
                  <Text style={styles.earnSub}>Go Visible to earn {pendingCount * 8}+ credits</Text>
                </View>
                <Text style={styles.earnArrow}>→</Text>
              </LinearGradient>
            </TouchableOpacity>
          )}

          {/* Toggle Card */}
          <View style={[styles.card, visible && styles.cardVisible]}>
            <View style={styles.toggleRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.toggleTitle}>
                  {visible ? '👁 You Are Visible' : '🙈 You Are Hidden'}
                </Text>
                <Text style={styles.toggleSub}>
                  {visible
                    ? 'Your location is privately tracked. Haters get proximity pings only.'
                    : 'Toggle on to accept active bounties and earn credits.'}
                </Text>
              </View>
              <GhostToggle
                value={visible}
                onValueChange={toggling ? undefined : toggleVisible}
                size="large"
              />
            </View>

            {visible && (
              <View style={{ marginTop: 16 }}>
                <StatusBadge status="safe" />
              </View>
            )}
          </View>

          {/* Stats Row */}
          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <Text style={styles.statNum}>{pendingCount}</Text>
              <Text style={styles.statLabel}>Pending</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={[styles.statNum, { color: colors.safe }]}>{activeCount}</Text>
              <Text style={styles.statLabel}>Active</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={[styles.statNum, { color: colors.gold }]}>+{earnings}</Text>
              <Text style={styles.statLabel}>To Earn</Text>
            </View>
          </View>

          {/* Privacy Callout */}
          <View style={styles.privacyBox}>
            <Text style={styles.privacyTitle}>🔒 Your Privacy</Text>
            <Text style={styles.privacyText}>
              Haters never see your GPS. They only get a ping when they're within 100m.
              If someone stays that close for 3+ minutes, tracking stops automatically and you're warned.
            </Text>
          </View>

          {/* Bounties List */}
          {bounties.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionHeader}>Bounties on You</Text>
              {bounties.map(b => <BountyCard key={b.id} bounty={b} isAvoider={false} />)}
            </View>
          )}

          {bounties.length === 0 && (
            <View style={styles.emptyState}>
              <Text style={styles.emptyEmoji}>🤷</Text>
              <Text style={styles.emptyText}>No one is avoiding you yet.</Text>
              <Text style={styles.emptySub}>Share your number and wait for the hate economy to work.</Text>
            </View>
          )}

        </ScrollView>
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
  creditsNum: { ...typography.bodyMedium, fontFamily: 'SpaceGrotesk_700Bold', fontSize: 16, color: colors.gold },
  earnBanner: { borderRadius: 16, overflow: 'hidden', marginBottom: 16 },
  earnGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: 'rgba(34,197,94,0.3)',
    borderRadius: 16,
  },
  earnEmoji: { fontSize: 28 },
  earnTitle: { ...typography.bodyMedium, color: colors.safe },
  earnSub: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  earnArrow: { fontSize: 20, color: colors.safe },
  card: {
    backgroundColor: colors.bgCard,
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardVisible: {
    borderColor: 'rgba(34,197,94,0.3)',
    backgroundColor: 'rgba(34,197,94,0.05)',
  },
  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 16 },
  toggleTitle: { ...typography.h3, color: colors.textPrimary },
  toggleSub: { ...typography.caption, color: colors.textSecondary, marginTop: 4, lineHeight: 18 },
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  statCard: {
    flex: 1,
    backgroundColor: colors.bgCard,
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  statNum: { ...typography.h2, color: colors.purple, fontSize: 26 },
  statLabel: { ...typography.caption, color: colors.textMuted, marginTop: 2 },
  privacyBox: {
    backgroundColor: colors.purpleDim,
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: colors.purpleBorder,
  },
  privacyTitle: { ...typography.bodyMedium, color: colors.purpleLight, marginBottom: 6 },
  privacyText: { ...typography.caption, color: colors.textSecondary, lineHeight: 18 },
  section: { marginTop: 4 },
  sectionHeader: { ...typography.label, color: colors.textSecondary, marginBottom: 12, fontSize: 11 },
  emptyState: { alignItems: 'center', paddingVertical: 40 },
  emptyEmoji: { fontSize: 48, marginBottom: 12 },
  emptyText: { ...typography.h3, color: colors.textSecondary },
  emptySub: { ...typography.body, color: colors.textMuted, textAlign: 'center', marginTop: 6 },
});
