import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';

export function StatusBadge({ status, distance }) {
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (status === 'warning') {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.08, duration: 600, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
        ])
      ).start();
      Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnim, { toValue: 1, duration: 800, useNativeDriver: false }),
          Animated.timing(glowAnim, { toValue: 0, duration: 800, useNativeDriver: false }),
        ])
      ).start();
    } else {
      pulseAnim.stopAnimation();
      glowAnim.stopAnimation();
      Animated.timing(pulseAnim, { toValue: 1, duration: 300, useNativeDriver: true }).start();
    }
  }, [status]);

  const isWarning = status === 'warning';
  const isSafe = status === 'safe';
  const isIdle = status === 'idle';

  const borderColor = glowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [colors.warningBorder, colors.warning],
  });

  return (
    // Outer view: borderColor animation (must use JS driver — color can't go native)
    <Animated.View
      style={[
        styles.badge,
        isWarning && styles.badgeWarning,
        isSafe && styles.badgeSafe,
        isIdle && styles.badgeIdle,
        isWarning && { borderColor },
      ]}
    >
      {/* Inner view: scale animation (native driver — transform only) */}
      <Animated.View
        style={[
          styles.inner,
          isWarning && { transform: [{ scale: pulseAnim }] },
        ]}
      >
        <Text style={styles.emoji}>
          {isWarning ? '⚠️' : isSafe ? '👻' : '💤'}
        </Text>
        <View>
          <Text style={[styles.label, isWarning && styles.textWarning, isSafe && styles.textSafe, isIdle && styles.textIdle]}>
            {isWarning ? 'PROXIMITY ALERT' : isSafe ? 'SAFE' : 'STANDBY'}
          </Text>
          {distance != null && isSafe && (
            <Text style={styles.distance}>{distance}m away</Text>
          )}
          {isWarning && distance != null && (
            <Text style={[styles.distance, { color: colors.warning }]}>Only {distance}m away!</Text>
          )}
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.bgCard,
    overflow: 'hidden',
  },
  badgeWarning: {
    backgroundColor: colors.warningDim,
    borderColor: colors.warningBorder,
  },
  badgeSafe: {
    backgroundColor: colors.safeDim,
    borderColor: 'rgba(34,197,94,0.3)',
  },
  badgeIdle: {
    backgroundColor: colors.bgCard,
    borderColor: colors.border,
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 24,
    paddingVertical: 18,
  },
  emoji: { fontSize: 30 },
  label: {
    ...typography.label,
    color: colors.textPrimary,
    fontSize: 12,
  },
  textWarning: { color: colors.warning },
  textSafe: { color: colors.safe },
  textIdle: { color: colors.textSecondary },
  distance: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
});
