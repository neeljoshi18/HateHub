import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  ScrollView, Alert, ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CreditDisplay } from '../components/CreditDisplay';
import { PaymentWebViewModal } from '../components/PaymentWebViewModal';
import { useAuth } from '../hooks/useAuth';
import { supabase } from '../lib/supabase';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';

export function ProfileScreen() {
  const { user, profile, refreshProfile } = useAuth();
  const [buying, setBuying] = useState(false);
  const [activePkg, setActivePkg] = useState(null); // { orderId, priceINR, credits, label }
  const [modalVisible, setModalVisible] = useState(false);

  const packages = [
    { credits: 20,  label: '👻 Starter',      priceINR: 49,  priceLabel: '₹49' },
    { credits: 50,  label: '💀 Phantom Pack',  priceINR: 99,  priceLabel: '₹99' },
    { credits: 100, label: '🔮 Ghost Lord',    priceINR: 179, priceLabel: '₹179' },
  ];

  async function openPayment(pkg) {
    if (buying) return;
    setBuying(true);
    try {
      // Use direct fetch for maximum reliability — avoids SDK-level auth issues
      const res = await fetch('https://gzsvrshvjudtyvtprilm.supabase.co/functions/v1/create-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer sb_publishable_yytubVvxaUHamYN_rUB4Ug_bsDvwbaB',
        },
        body: JSON.stringify({ amount: pkg.priceINR, userId: user.id }),
      });

      const data = await res.json();
      console.log('create-order response:', JSON.stringify(data));

      if (!res.ok || !data?.id) {
        Alert.alert('Error', data?.error ?? `Order failed (${res.status}). Try again.`);
        return;
      }

      setActivePkg({ ...pkg, orderId: data.id });
      setModalVisible(true);
    } catch (e) {
      console.error('openPayment error:', e);
      Alert.alert('Error', e.message);
    } finally {
      setBuying(false);
    }
  }

  async function handlePaymentSuccess(newCredits) {
    await refreshProfile();
    Alert.alert('💰 Credits Added!', `Your new balance: ${newCredits} credits.`);
  }

  // 🔧 DEV ONLY — remove before production
  async function addTestCredits() {
    setBuying(true);
    const { error } = await supabase
      .from('profiles')
      .update({ credits: (profile?.credits ?? 0) + 50 })
      .eq('id', user.id);
    await refreshProfile();
    setBuying(false);
    if (!error) Alert.alert('✅ Test Credits Added', '+50 credits added instantly.');
  }

  async function signOut() {
    Alert.alert('Sign Out', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: () => supabase.auth.signOut(),
      },
    ]);
  }

  return (
    <LinearGradient colors={[colors.bg, '#0A0A14']} style={styles.flex}>
      <SafeAreaView style={styles.flex}>
        <ScrollView contentContainerStyle={styles.scroll}>

          {/* Avatar + Credit */}
          <View style={styles.profileCard}>
            <LinearGradient
              colors={['#8B5CF6', '#6D28D9']}
              style={styles.avatar}
            >
              <Text style={styles.avatarEmoji}>👻</Text>
            </LinearGradient>
            <Text style={styles.phoneNum}>{profile?.phone ?? user?.phone ?? 'Unknown'}</Text>
            <Text style={styles.memberSince}>Phantom Member</Text>
            <View style={styles.balancePill}>
              <CreditDisplay credits={profile?.credits} size="large" />
            </View>
          </View>

          {/* Buy Credits */}
          <Text style={styles.sectionHeader}>TOP UP CREDITS</Text>

          {/* 🔧 DEV ONLY — remove before shipping */}
          <TouchableOpacity
            style={styles.testBtn}
            onPress={addTestCredits}
            disabled={buying}
            activeOpacity={0.8}
          >
            <Text style={styles.testBtnText}>⚡ DEV: Add 50 Test Credits</Text>
          </TouchableOpacity>
          <View style={styles.packRow}>
            {packages.map((pkg) => (
              <TouchableOpacity
                key={pkg.credits}
                style={styles.packCard}
                onPress={() => openPayment(pkg)}
                disabled={buying}
                activeOpacity={0.8}
              >
                <LinearGradient
                  colors={['#1A1A27', '#111118']}
                  style={styles.packGrad}
                >
                  <Text style={styles.packLabel}>{pkg.label}</Text>
                  <Text style={styles.packAmount}>+{pkg.credits}</Text>
                  {buying
                    ? <ActivityIndicator size="small" color={colors.purple} />
                    : <Text style={styles.packPrice}>{pkg.priceLabel}</Text>
                  }
                </LinearGradient>
              </TouchableOpacity>
            ))}
          </View>

          {/* Razorpay Payment Modal */}
          <PaymentWebViewModal
            visible={modalVisible}
            pkg={activePkg}
            userId={user?.id}
            phone={profile?.phone ?? user?.phone}
            onSuccess={handlePaymentSuccess}
            onClose={() => { setModalVisible(false); setActivePkg(null); }}
          />

          {/* Info Rows */}
          <View style={styles.infoSection}>
            <Text style={styles.sectionHeader}>HOW IT WORKS</Text>
            {[
              { emoji: '💀', title: 'Avoider', desc: 'Pay 10 credits. Stay away from someone, get proximity pings.' },
              { emoji: '💰', title: 'Avoidee', desc: 'Go Visible, earn 8 credits. Your GPS is never exposed.' },
              { emoji: '⚠️', title: 'Safety First', desc: 'If you\'re followed for 3+ min within 20m, tracking auto-stops.' },
              { emoji: '🔒', title: 'Anonymous', desc: 'Avoiders never see your location. Avoidees never know who placed the bounty.' },
            ].map(item => (
              <View key={item.title} style={styles.infoRow}>
                <Text style={styles.infoEmoji}>{item.emoji}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.infoTitle}>{item.title}</Text>
                  <Text style={styles.infoDesc}>{item.desc}</Text>
                </View>
              </View>
            ))}
          </View>

          {/* Sign Out */}
          <TouchableOpacity style={styles.signOutBtn} onPress={signOut} activeOpacity={0.8}>
            <Text style={styles.signOutText}>Sign Out</Text>
          </TouchableOpacity>

        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { padding: 20, paddingBottom: 60 },
  profileCard: {
    backgroundColor: colors.bgCard,
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
    marginBottom: 28,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 6,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  avatarEmoji: { fontSize: 38 },
  phoneNum: { ...typography.h3, color: colors.textPrimary },
  memberSince: { ...typography.caption, color: colors.textMuted },
  balancePill: {
    marginTop: 12,
    backgroundColor: colors.goldDim,
    borderRadius: 20,
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.3)',
  },
  sectionHeader: {
    ...typography.label,
    color: colors.textSecondary,
    fontSize: 11,
    marginBottom: 12,
  },
  packRow: { flexDirection: 'row', gap: 10, marginBottom: 28 },
  testBtn: {
    backgroundColor: '#1a2a1a',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2a4a2a',
    padding: 14,
    alignItems: 'center',
    marginBottom: 12,
  },
  testBtnText: { ...typography.bodyMedium, color: '#4ade80', fontSize: 13 },

  packCard: { flex: 1, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: colors.border },
  packGrad: { padding: 14, alignItems: 'center', gap: 4 },
  packLabel: { ...typography.caption, color: colors.textSecondary, textAlign: 'center' },
  packAmount: { ...typography.h3, color: colors.gold, fontSize: 22 },
  packPrice: { ...typography.caption, color: colors.textMuted },
  infoSection: { marginBottom: 28 },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  infoEmoji: { fontSize: 22, marginTop: 1 },
  infoTitle: { ...typography.bodyMedium, color: colors.textPrimary, marginBottom: 2 },
  infoDesc: { ...typography.caption, color: colors.textSecondary, lineHeight: 17 },
  signOutBtn: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.warningBorder,
    padding: 16,
    alignItems: 'center',
    backgroundColor: colors.warningDim,
  },
  signOutText: { ...typography.bodyMedium, color: colors.warning },
});
