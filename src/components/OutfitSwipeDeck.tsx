import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import type { Ref } from 'react';
import { useCallback, useEffect, useImperativeHandle, useMemo, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import type { SharedValue } from 'react-native-reanimated';
import Animated, {
    Easing, Extrapolation, interpolate, Keyframe, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { OutfitBoard } from '@/components/OutfitBoard';
import { Palette, Radius } from '@/constants/theme';
import type { Outfit } from '@/types';

export type SwipeDirection = 'left' | 'right';

export interface SwipeDeckHandle {
  /** Fait partir la carte du dessus, comme si on l'avait glissée. */
  swipe: (direction: SwipeDirection) => void;
}

interface Props {
  outfit: Outfit;
  /** Vrai s'il reste une tenue derrière : on affiche alors une « pile » de cartes. */
  hasNext: boolean;
  onSwipe: (direction: SwipeDirection) => void;
  height: number;
  /** Position du crochet qui tient la carte, en % de sa largeur : elle se balance autour de ce point. */
  hookAt: string;
  ref?: Ref<SwipeDeckHandle>;
}

interface CardProps extends Props {
  /** Appelé dès que le choix est fait, avant que la carte ne sorte (déclenche l'animation). */
  onChoice: (direction: SwipeDirection) => void;
}

const HEART = '#6C3BF0';
const CROSS = '#C22645';

const BEHIND_SCALE = 0.94;
const BEHIND_OFFSET = 12;

// ---------- Retour haptique (appelé depuis le thread UI via scheduleOnRN) ----------
/** Petit « tic » quand le doigt franchit le seuil de validation. */
function tickHaptic() {
  Haptics.selectionAsync().catch(() => {});
}

/** Garder = vibration de succès, passer = choc léger. */
function swipeHaptic(direction: SwipeDirection) {
  const run = direction === 'right'
    ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  run.catch(() => {});
}

const keyOf = (outfit: Outfit) => outfit.items.map((i) => i.id).join('|');

/** Envoie la carte hors de l'écran puis prévient React. Utilisable depuis le geste ou depuis un bouton. */
function flyOut(
  translateX: SharedValue<number>,
  locked: SharedValue<boolean>,
  direction: SwipeDirection,
  width: number,
  onSwipe: (direction: SwipeDirection) => void,
  onChoice: (direction: SwipeDirection) => void,
) {
  'worklet';
  if (locked.value) return;
  locked.value = true;
  scheduleOnRN(swipeHaptic, direction);
  scheduleOnRN(onChoice, direction);
  const destination = direction === 'right' ? width * 1.4 : -width * 1.4;
  translateX.value = withTiming(destination, { duration: 220 }, (finished) => {
    if (finished) scheduleOnRN(onSwipe, direction);
  });
}

function SwipeCard({ outfit, hasNext, onSwipe, onChoice, height, hookAt, ref }: CardProps) {
  const { width } = useWindowDimensions();
  const translateX = useSharedValue(0);
  const reduceMotion = useReducedMotion();
  const swing = useSharedValue(reduceMotion ? 0 : 5); // degrés : la carte qu'on vient d'accrocher se balance puis s'arrête
  const locked = useSharedValue(false);
  const armed = useSharedValue(0); // -1 / 0 / 1 : côté du seuil franchi pendant le glissement

  useEffect(() => {
    swing.value = withSpring(0, { damping: 5, stiffness: 90, mass: 0.9 });
  }, [swing]);

  useImperativeHandle(ref, () => ({
    swipe: (direction) => flyOut(translateX, locked, direction, width, onSwipe, onChoice),
  }), [translateX, locked, width, onSwipe, onChoice]);

  const pan = useMemo(
    () => Gesture.Pan()
      .activeOffsetX([-10, 10])
      .failOffsetY([-24, 24])
      .onUpdate((e) => {
        if (locked.value) return;
        // eslint-disable-next-line react-hooks/immutability -- Reanimated shared values must be mutated in gesture worklets.
        translateX.value = e.translationX;
        // Tic haptique à chaque franchissement du seuil (et à chaque retour au-dessus)
        const side = Math.abs(e.translationX) > width * 0.28 ? Math.sign(e.translationX) : 0;
        if (side !== armed.value) {
          // eslint-disable-next-line react-hooks/immutability -- Reanimated shared values must be mutated in gesture worklets.
          armed.value = side;
          if (side !== 0) scheduleOnRN(tickHaptic);
        }
      })
      .onEnd((e) => {
        if (locked.value) return;
        // eslint-disable-next-line react-hooks/immutability -- Reanimated shared values must be mutated in gesture worklets.
        armed.value = 0;
        // On tient compte de la vitesse : un petit coup sec suffit
        const projected = e.translationX + e.velocityX * 0.15;
        if (Math.abs(projected) < width * 0.28) {
          // eslint-disable-next-line react-hooks/immutability -- Reanimated shared values must be mutated in gesture worklets.
          translateX.value = withTiming(0, { duration: 180, easing: Easing.out(Easing.cubic) });
          return;
        }
        flyOut(translateX, locked, projected > 0 ? 'right' : 'left', width, onSwipe, onChoice);
      }),
    [armed, locked, onSwipe, onChoice, translateX, width],
  );

  const cardStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      // Le bas de la carte traîne derrière le crochet, comme un vêtement sur un cintre
      { rotateZ: `${swing.value + interpolate(translateX.value, [-width, 0, width], [-18, 0, 18], Extrapolation.CLAMP)}deg` },
    ],
  }));

  // Cœur violet (droite) ou croix rouge (gauche) qui grandit au centre de la carte
  const heartStyle = useAnimatedStyle(() => {
    const p = interpolate(translateX.value, [10, width * 0.28], [0, 1], Extrapolation.CLAMP);
    return { opacity: p, transform: [{ scale: 0.5 + 0.5 * p }] };
  });
  const crossStyle = useAnimatedStyle(() => {
    const p = interpolate(translateX.value, [-width * 0.28, -10], [1, 0], Extrapolation.CLAMP);
    return { opacity: p, transform: [{ scale: 0.5 + 0.5 * p }] };
  });

  // La carte de derrière grandit quand on tire celle du dessus
  const plateStyle = useAnimatedStyle(() => {
    const progress = interpolate(Math.abs(translateX.value), [0, width * 0.4], [0, 1], Extrapolation.CLAMP);
    return {
      opacity: 0.6 + 0.4 * progress,
      transform: [
        { translateY: BEHIND_OFFSET * (1 - progress) },
        { scale: BEHIND_SCALE + (1 - BEHIND_SCALE) * progress },
      ],
    };
  });

  return (
    <View style={{ height }}>
      {hasNext && <Animated.View style={[styles.plate, plateStyle]} />}

      <GestureDetector gesture={pan}>
        <Animated.View style={[styles.card, { transformOrigin: [hookAt, 0, 0] }, cardStyle]}>
          <OutfitBoard items={outfit.items} style={styles.board} />
          {outfit.notes.length > 0 && (
            <View style={styles.notes}>
              {outfit.notes.map((note) => <Text key={note} style={styles.note}>{note}</Text>)}
            </View>
          )}
          <View pointerEvents="none" style={styles.overlay}>
            <Animated.View style={[styles.overlayIcon, heartStyle]}>
              <MaterialCommunityIcons name="heart" size={64} color={HEART} />
            </Animated.View>
            <Animated.View style={[styles.overlayIcon, crossStyle]}>
              <MaterialCommunityIcons name="close-thick" size={64} color={CROSS} />
            </Animated.View>
          </View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

// Le cœur ou la croix apparaît, grossit puis tombe vers le bas de l'écran
const burstKeyframe = new Keyframe({
  0: { opacity: 0, transform: [{ translateY: 0 }, { scale: 0.4 }] },
  20: { opacity: 1, transform: [{ translateY: -10 }, { scale: 1.25 }], easing: Easing.out(Easing.back(2)) },
  45: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] },
  100: { opacity: 0, transform: [{ translateY: 420 }, { scale: 0.7 }], easing: Easing.in(Easing.cubic) },
}).duration(900);

function Burst({ direction, onDone }: { direction: SwipeDirection; onDone: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onDone, 950);
    return () => clearTimeout(timer);
  }, [onDone]);
  return (
    <Animated.View pointerEvents="none" entering={burstKeyframe} style={styles.burst}>
      <MaterialCommunityIcons
        name={direction === 'right' ? 'heart' : 'close-thick'}
        size={96}
        color={direction === 'right' ? HEART : CROSS}
      />
    </Animated.View>
  );
}

/** Pile de cartes : la tenue du dessus se glisse, celle de derrière attend. */
export function OutfitSwipeDeck(props: Props) {
  const [bursts, setBursts] = useState<{ id: number; direction: SwipeDirection }[]>([]);
  const onChoice = useCallback((direction: SwipeDirection) => {
    setBursts((b) => [...b, { id: Date.now(), direction }]);
  }, []);
  const removeBurst = useCallback((id: number) => setBursts((b) => b.filter((x) => x.id !== id)), []);

  return (
    <View>
      {/* key = une nouvelle carte repart toujours de zéro (position, animation d'entrée, verrou) */}
      <SwipeCard key={keyOf(props.outfit)} {...props} onChoice={onChoice} />
      {bursts.map((b) => <Burst key={b.id} direction={b.direction} onDone={() => removeBurst(b.id)} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  plate: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: Palette.surfaceSelected, borderRadius: Radius.card,
  },
  card: { flex: 1, backgroundColor: Palette.studio, borderRadius: Radius.card },
  board: { flex: 1 },
  notes: { paddingHorizontal: 10, paddingBottom: 10, gap: 6 },
  note: {
    backgroundColor: Palette.warningSoft, color: Palette.warning, fontSize: 14, lineHeight: 19, fontWeight: '600',
    borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8, overflow: 'hidden',
  },
  overlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  overlayIcon: {
    position: 'absolute', width: 112, height: 112, borderRadius: 56,
    backgroundColor: Palette.white, alignItems: 'center', justifyContent: 'center',
  },
  burst: { position: 'absolute', alignSelf: 'center', top: '30%', zIndex: 10 },
});
