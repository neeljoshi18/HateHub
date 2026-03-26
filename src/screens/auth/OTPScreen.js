import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform,
  ActivityIndicator, Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Notifications from 'expo-notifications';
import { supabase } from '../../lib/supabase';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';

const EAS_PROJECT_ID = '0e84880a-5309-4d45-b9e7-9154d13decde';

async function registerPushToken(userId) {
  try {
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== 'granted') return;
    const tokenData = await Notifications.getExpoPushTokenAsync({
      projectId: EAS_PROJECT_ID,
    });
    console.log('Push token registered:', tokenData.data);
    await supabase.from('profiles').upsert(
      { id: userId, push_token: tokenData.data },
      { onConflict: 'id' }
    );
  } catch (e) {
    console.log('Push token registration failed:', e.message);
  }
}

export function OTPScreen({ route, navigation }) {
  const { phone } = route.params;
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);

  async function verifyOTP() {
    if (otp.length < 6) {
      Alert.alert('Enter the 6-digit code');
      return;
    }
    setLoading(true);
    const { data, error } = await supabase.auth.verifyOtp({
      phone,
      token: otp,
      type: 'sms',
    });
    if (error) {
      setLoading(false);
      Alert.alert('Verification failed', error.message);
      return;
    }

    const userId = data.user?.id;
    if (userId) {
      // Ensure profile row exists
      await supabase.from('profiles').upsert(
        { id: userId, phone, credits: 50 },
        { onConflict: 'id' }
      );
      await registerPushToken(userId);
    }
    setLoading(false);
    // Navigation is handled by auth state change in App.js
  }

  return (
    <LinearGradient colors={[colors.bg, '#0E0E1A']} style={styles.flex}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.container}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.back}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>

        <View style={styles.hero}>
          <Text style={styles.lockEmoji}>🔐</Text>
          <Text style={styles.title}>Verify</Text>
          <Text style={styles.sub}>Code sent to {phone}</Text>
        </View>

        <View style={styles.card}>
          <TextInput
            style={styles.otpInput}
            value={otp}
            onChangeText={t => setOtp(t.replace(/\D/g, '').slice(0, 6))}
            placeholder="••••••"
            placeholderTextColor={colors.textMuted}
            keyboardType="number-pad"
            maxLength={6}
            autoFocus
          />

          <TouchableOpacity
            style={[styles.btn, loading && styles.btnDisabled]}
            onPress={verifyOTP}
            disabled={loading}
            activeOpacity={0.8}
          >
            <LinearGradient
              colors={['#8B5CF6', '#6D28D9']}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={styles.btnGradient}
            >
              {loading
                ? <ActivityIndicator color="#fff" />
                : <Text style={styles.btnText}>Confirm & Enter 👻</Text>
              }
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, justifyContent: 'center', padding: 24 },
  back: { position: 'absolute', top: 60, left: 24 },
  backText: { ...typography.bodyMedium, color: colors.purple },
  hero: { alignItems: 'center', marginBottom: 40 },
  lockEmoji: { fontSize: 56, marginBottom: 12 },
  title: { ...typography.h1, color: colors.textPrimary },
  sub: { ...typography.body, color: colors.textSecondary, marginTop: 6 },
  card: {
    backgroundColor: colors.bgCard,
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 16,
  },
  otpInput: {
    backgroundColor: colors.bgElevated,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.purpleBorder,
    height: 64,
    textAlign: 'center',
    ...typography.h2,
    color: colors.purple,
    letterSpacing: 16,
  },
  btn: { borderRadius: 14, overflow: 'hidden' },
  btnDisabled: { opacity: 0.6 },
  btnGradient: { height: 54, alignItems: 'center', justifyContent: 'center' },
  btnText: { ...typography.bodyMedium, color: '#fff', fontSize: 16 },
});
