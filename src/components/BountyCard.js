import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';

export function BountyCard({ bounty, isAvoider = false }) {
  const statusColor =
    bounty.status === 'active' ? colors.safe :
    bounty.status === 'pending' ? colors.gold :
    colors.textMuted;

  const statusLabel =
    bounty.status === 'active' ? 'ACTIVE — EARNING' :
    bounty.status === 'pending' ? 'PENDING ACCEPT' :
    'EXPIRED';

  return (
    <View style={styles.card}>
      <View style={styles.iconWrap}>
        <Text style={styles.icon}>💀</Text>
      </View>
      <View style={styles.info}>
        {isAvoider ? (
          <Text style={styles.target} numberOfLines={1}>
            {'••••' + (bounty.avoidee_phone?.slice(-4) || '????')}
          </Text>
        ) : (
          <Text style={styles.target}>Anonymous Hater</Text>
        )}
        <View style={styles.statusRow}>
          <View style={[styles.dot, { backgroundColor: statusColor }]} />
          <Text style={[styles.statusText, { color: statusColor }]}>{statusLabel}</Text>
        </View>
      </View>
      <View style={styles.amountCol}>
        <Text style={styles.amountLabel}>{isAvoider ? 'PAID' : 'EARN'}</Text>
        <Text style={[styles.amount, { color: isAvoider ? colors.warning : colors.safe }]}>
          {isAvoider ? `-${bounty.amount}` : `+${bounty.amount - 2}`}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bgCard,
    borderRadius: 16,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 12,
  },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: colors.bgElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: { fontSize: 20 },
  info: { flex: 1 },
  target: {
    ...typography.bodyMedium,
    color: colors.textPrimary,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 3,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    ...typography.caption,
    fontFamily: 'SpaceGrotesk_600SemiBold',
    fontSize: 11,
    letterSpacing: 0.8,
  },
  amountCol: { alignItems: 'flex-end' },
  amountLabel: {
    ...typography.caption,
    color: colors.textMuted,
    fontSize: 10,
    letterSpacing: 1,
  },
  amount: {
    ...typography.h3,
    fontSize: 20,
  },
});
