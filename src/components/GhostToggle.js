import React, { useRef, useEffect } from 'react';
import { TouchableOpacity, Animated, StyleSheet, View } from 'react-native';
import { colors } from '../theme/colors';

export function GhostToggle({ value, onValueChange, size = 'large' }) {
  const translateX = useRef(new Animated.Value(value ? 1 : 0)).current;
  const bgColor = useRef(new Animated.Value(value ? 1 : 0)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(translateX, {
        toValue: value ? 1 : 0,
        useNativeDriver: true,
        tension: 80,
        friction: 8,
      }),
      Animated.timing(bgColor, {
        toValue: value ? 1 : 0,
        duration: 250,
        useNativeDriver: false,
      }),
    ]).start();
  }, [value]);

  const handlePress = () => {
    Animated.sequence([
      Animated.timing(scaleAnim, { toValue: 0.94, duration: 80, useNativeDriver: true }),
      Animated.timing(scaleAnim, { toValue: 1, duration: 120, useNativeDriver: true }),
    ]).start();
    onValueChange(!value);
  };

  const isLarge = size === 'large';
  const trackW = isLarge ? 72 : 52;
  const trackH = isLarge ? 38 : 28;
  const thumbSize = isLarge ? 30 : 22;
  const travel = trackW - thumbSize - (trackH - thumbSize);

  const animatedBg = bgColor.interpolate({
    inputRange: [0, 1],
    outputRange: [colors.toggleOff, colors.toggleOn],
  });

  const animatedTranslateX = translateX.interpolate({
    inputRange: [0, 1],
    outputRange: [4, travel],
  });

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <TouchableOpacity onPress={handlePress} activeOpacity={1}>
        <Animated.View
          style={[
            styles.track,
            { width: trackW, height: trackH, borderRadius: trackH / 2, backgroundColor: animatedBg },
          ]}
        >
          <Animated.Text
            style={[
              styles.thumb,
              {
                width: thumbSize,
                height: thumbSize,
                lineHeight: thumbSize,
                fontSize: isLarge ? 16 : 12,
                transform: [{ translateX: animatedTranslateX }],
              },
            ]}
          >
            👻
          </Animated.Text>
        </Animated.View>
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  track: {
    justifyContent: 'center',
    shadowColor: colors.purple,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 4,
  },
  thumb: {
    textAlign: 'center',
    position: 'absolute',
  },
});
