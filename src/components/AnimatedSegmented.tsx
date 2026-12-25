import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { type LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { Palette } from '@/constants/theme';

const PADDING = 3;
const SPRING = { damping: 18, stiffness: 220, mass: 0.8 };

interface Option<T extends string> {
  key: T;
  label: string;
}

interface Props<T extends string> {
  options: Option<T>[];
  value: T;
  onChange: (key: T) => void;
  /** Posé sur un paysage : piste sombre translucide et textes blancs. */
  onImage?: boolean;
}

export function AnimatedSegmented<T extends string>({ options, value, onChange, onImage }: Props<T>) {
  const [width, setWidth] = useState(0);
  const index = Math.max(0, options.findIndex((o) => o.key === value));
  const pos = useSharedValue(index); // position (fractionnaire) de la pastille

  // Glisse vers la nouvelle option quand la valeur change.
  useEffect(() => {
    pos.value = withSpring(index, SPRING);
  }, [index, pos]);

  const pillWidth = width > 0 ? (width - PADDING * 2) / options.length : 0;

  const pillStyle = useAnimatedStyle(() => ({
    width: pillWidth,
    transform: [{ translateX: pos.value * pillWidth }],
  }));

  return (
    <View
      style={[styles.track, onImage && styles.trackOnImage]}
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
    >
      {pillWidth > 0 && <Animated.View style={[styles.pill, onImage && { backgroundColor: Palette.white }, pillStyle]} />}
      {options.map((o) => {
        const active = o.key === value;
        return (
          <Pressable
            key={o.key}
            style={styles.segment}
            onPress={() => {
              if (active) return;
              Haptics.selectionAsync().catch(() => {});
              onChange(o.key);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
          >
            <Text
              style={[
                styles.label,
                active && styles.labelActive,
                onImage && { color: active ? Palette.black : Palette.white },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', padding: PADDING, borderRadius: 999, backgroundColor: Palette.surfaceRaised },
  trackOnImage: { backgroundColor: 'rgba(14,10,36,0.38)' },
  pill: {
    position: 'absolute', top: PADDING, bottom: PADDING, left: PADDING, borderRadius: 999,
    backgroundColor: Palette.ink,
  },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 38, paddingHorizontal: 6 },
  label: { fontWeight: '600', fontSize: 15, color: Palette.textSecondary },
  labelActive: { color: Palette.onInk },
});
