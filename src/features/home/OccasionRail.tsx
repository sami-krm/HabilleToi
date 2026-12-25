import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { STYLE_OPTIONS } from '@/constants/clothing';
import { Palette } from '@/constants/theme';
import type { Style } from '@/types';

const SIDE = 20;          // marge latérale de l'accueil
const RAIL_TOP = 42;
const RAIL = 3;
const HOOK = { width: 21, height: 39 };
const HOOK_EYE = 0.27;    // la tringle passe dans la boucle du crochet, à 27 % de sa hauteur

const indexOf = (value: Style) => Math.max(0, STYLE_OPTIONS.findIndex((o) => o.key === value));

/** Où le crochet tient la carte de tenue, en % de sa largeur. */
export const hookPosition = (value: Style) => `${((indexOf(value) + 0.5) / STYLE_OPTIONS.length) * 100}%`;

/** Les occasions sont posées sur une tringle : un crochet glisse jusqu'à celle qu'on choisit et tient la tenue. */
export function OccasionRail({ value, onChange }: { value: Style; onChange: (value: Style) => void }) {
  const { width } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const index = indexOf(value);
  const column = (width - SIDE * 2) / STYLE_OPTIONS.length;
  const position = useSharedValue(index);

  useEffect(() => {
    position.value = reduceMotion ? index : withSpring(index, { damping: 15, stiffness: 170, mass: 0.8 });
  }, [index, position, reduceMotion]);

  const hookStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: (position.value + 0.5) * column - HOOK.width / 2 }],
  }));

  return (
    <View style={styles.root}>
      <View style={styles.rail} />
      <View style={styles.row}>
        {STYLE_OPTIONS.map((option) => {
          const active = option.key === value;
          return (
            <Pressable
              key={option.key}
              style={styles.option}
              onPress={() => {
                if (active) return;
                Haptics.selectionAsync().catch(() => {});
                onChange(option.key);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Occasion : ${option.label}`}
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.label, active && styles.labelActive]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Animated.View style={[styles.hook, hookStyle]} pointerEvents="none">
        <Image source={require('@/assets/images/hook.png')} style={styles.hookImage} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { height: RAIL_TOP + HOOK.height * (1 - HOOK_EYE) - 6 }, // le crochet passe 6 pt sous la carte
  rail: {
    position: 'absolute', top: RAIL_TOP, left: -SIDE, right: -SIDE, height: RAIL, backgroundColor: Palette.hairline,
  },
  row: { flexDirection: 'row', height: RAIL_TOP + RAIL },
  option: { flex: 1, alignItems: 'center', paddingTop: 7 },
  label: { color: Palette.textSecondary, fontSize: 16, lineHeight: 21, fontWeight: '500' },
  labelActive: { color: Palette.text, fontWeight: '700' },
  hook: { position: 'absolute', top: RAIL_TOP + RAIL / 2 - HOOK.height * HOOK_EYE, left: 0 },
  hookImage: { ...HOOK, tintColor: Palette.sun },
});
