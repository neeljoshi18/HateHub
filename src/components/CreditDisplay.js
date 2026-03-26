import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';

export function CreditDisplay({ credits, size = 'normal' }) {
  const isLarge = size === 'large';
  return (
    <View style={styles.container}>
      <Text style={[styles.amount, isLarge && styles.amountLarge]}>{credits ?? 0}</Text>
      <Text style={styles.label}>CREDITS</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
  },
  amount: {
    ...typography.h2,
    color: colors.gold,
    fontSize: 28,
  },
  amountLarge: {
    fontSize: 48,
  },
  label: {
    ...typography.label,
    color: colors.gold,
    opacity: 0.7,
    fontSize: 10,
    marginTop: 2,
  },
});
