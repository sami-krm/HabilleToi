import { Animated, Platform, StyleSheet, View } from 'react-native';

import { HeaderGradient, Palette, SoftGradient } from '@/constants/theme';

type Variant = 'hero' | 'soft';

const HEIGHT: Record<Variant, number> = { hero: 900, soft: 520 };

// Quelques étoiles fixes dans le haut du ciel (positions en %, toujours les mêmes d'un écran à l'autre)
const STARS = Array.from({ length: 28 }, (_, i) => ({
  left: `${(i * 37 + 11) % 100}%` as const,
  top: `${(i * 23 + 7) % 55}%` as const,
  size: i % 5 === 0 ? 2.5 : 1.5,
  opacity: 0.25 + ((i * 13) % 5) / 10,
}));

interface Props {
  variant?: Variant;
  /** Défilement de l'écran : le dégradé remonte avec le contenu. */
  scrollY?: Animated.Value;
}

/** Fond d'écran : ciel de nuit violet, étoilé en haut, qui se fond dans l'indigo. */
export default function AuroraBackground({ variant = 'soft', scrollY }: Props) {
  const gradient = variant === 'hero' ? HeaderGradient : SoftGradient;
  const translateY = scrollY
    ? scrollY.interpolate({ inputRange: [-1, 0, 1], outputRange: [0, 0, -1], extrapolateLeft: 'clamp' })
    : 0;
  return (
    <View style={[StyleSheet.absoluteFill, styles.root]} pointerEvents="none">
      <Animated.View
        style={[
          styles.gradient,
          { height: HEIGHT[variant], transform: [{ translateY }] },
          // Le web ne connaît que la propriété CSS standard
          Platform.OS === 'web' ? ({ backgroundImage: gradient } as object) : { experimental_backgroundImage: gradient },
        ]}
      >
        {STARS.map((star, i) => (
          <View
            key={i}
            style={[styles.star, { left: star.left, top: star.top, width: star.size, height: star.size, opacity: star.opacity }]}
          />
        ))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: Palette.background },
  gradient: { position: 'absolute', top: 0, left: 0, right: 0 },
  star: { position: 'absolute', borderRadius: 2, backgroundColor: Palette.white },
});
