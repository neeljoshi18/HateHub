import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform,
  ActivityIndicator, Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { supabase } from '../../lib/supabase';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';

export function PhoneScreen({ navigation }) {
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);

  async function sendOTP() {
    // Normalize: strip all spaces so "+91 98765" → "+9198765"
    const cleaned = phone.trim().replace(/\s+/g, '');
    if (!cleaned.startsWith('+') || cleaned.length < 10) {
      Alert.alert('Invalid number', 'Enter a phone number with country code, e.g. +91 9876543210');
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.signInWithOtp({ phone: cleaned });
    setLoading(false);
    if (error) {
      Alert.alert('Error', error.message);
    } else {
      navigation.navigate('OTP', { phone: cleaned });
    }
  }

  return (
    <LinearGradient colors={[colors.bg, '#0E0E1A']} style={styles.flex}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.container}
      >
        <View style={styles.hero}>
          <Text style={styles.ghost}>👻</Text>
          <Text style={styles.title}>Phantom</Text>
          <Text style={styles.tagline}>Social Un-Networking</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Enter your number</Text>
          <Text style={styles.cardSub}>We'll send a one-time code to verify you.</Text>

          <View style={styles.inputWrap}>
            <Text style={styles.flag}>📱</Text>
            <TextInput
              style={styles.input}
              value={phone}
              onChangeText={setPhone}
              placeholder="+91 9876543210"
              placeholderTextColor={colors.textMuted}
              keyboardType="phone-pad"
              autoComplete="tel"
            />
          </View>

          <TouchableOpacity
            style={[styles.btn, loading && styles.btnDisabled]}
            onPress={sendOTP}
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
                : <Text style={styles.btnText}>Get Code →</Text>
              }
            </LinearGradient>
          </TouchableOpacity>

          <Text style={styles.disclaimer}>
            By continuing, you agree to Phantom's privacy-first terms. Your location is never shared raw.
          </Text>
        </View>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, justifyContent: 'center', padding: 24 },
  hero: { alignItems: 'center', marginBottom: 40 },
  ghost: { fontSize: 64, marginBottom: 12 },
  title: { ...typography.h1, color: colors.textPrimary, fontSize: 40 },
  tagline: { ...typography.label, color: colors.purple, marginTop: 4 },
  card: {
    backgroundColor: colors.bgCard,
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTitle: { ...typography.h3, color: colors.textPrimary, marginBottom: 6 },
  cardSub: { ...typography.body, color: colors.textSecondary, marginBottom: 24 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bgElevated,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingHorizontal: 16,
    marginBottom: 16,
    height: 56,
    gap: 10,
  },
  flag: { fontSize: 20 },
  input: {
    flex: 1,
    ...typography.body,
    color: colors.textPrimary,
    fontSize: 17,
  },
  btn: { borderRadius: 14, overflow: 'hidden', marginBottom: 16 },
  btnDisabled: { opacity: 0.6 },
  btnGradient: {
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { ...typography.bodyMedium, color: '#fff', fontSize: 16 },
  disclaimer: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 18,
  },
});
