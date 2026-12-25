import AsyncStorage from '@react-native-async-storage/async-storage';
import { type Href, router } from 'expo-router';
import { type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View, type ViewStyle } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Button } from '@/components/Button';
import { Palette, Radius, Type } from '@/constants/theme';

const TUTORIAL_KEY = '@app/tutorial-seen';

/** Vrai si le tuto n'a encore jamais été vu sur ce téléphone. */
export async function shouldShowTutorial(): Promise<boolean> {
  try { return (await AsyncStorage.getItem(TUTORIAL_KEY)) === null; } catch { return false; }
}

// ---------- Étapes : un élément réel de chaque écran, éclairé pendant que le reste s'assombrit ----------
interface Step { route: Href; target: string; title: string; text: string }

const STEPS: Step[] = [
  { route: '/', target: 'home-weather', title: 'Le temps qu’il fait', text: 'La température et le conseil du jour. Touche-les pour voir la pluie, le vent et le ressenti. Ta ville se change tout en haut.' },
  { route: '/', target: 'home-occasion', title: 'Où vas-tu ?', text: 'Casual, sport, formel ou soirée : le crochet se place sur ton choix et la tenue change.' },
  { route: '/', target: 'home-outfit', title: 'Ta tenue du jour', text: 'Glisse à gauche pour en voir une autre, à droite pour la garder en favori. « Je la porte » la note dans ton historique.' },
  { route: '/', target: 'home-hours', title: 'Heure par heure', text: 'La température et le risque de pluie des prochaines heures.' },
  { route: '/wardrobe', target: 'wardrobe-add', title: 'Remplis ton dressing', text: 'Prends tes vêtements en photo : l’app reconnaît leur type et leurs couleurs. Tu peux aussi partir d’une photo de toi ou d’un achat en ligne.' },
  { route: '/wardrobe', target: 'wardrobe-tabs', title: 'Retrouve une pièce', text: 'Trie par type, ou affiche ce qui est à laver. Un appui long sur un vêtement le passe de propre à sale.' },
  { route: '/trip', target: 'trip-new', title: 'Prépare ta valise', text: 'Donne une destination et des dates : l’app choisit quoi emporter selon la météo sur place.' },
  { route: '/outfits', target: 'outfits-tabs', title: 'Mes tenues', text: 'Tes favoris, et l’historique de ce que tu as porté.' },
  { route: '/', target: 'home-profile', title: 'Ton profil', text: 'Rappel du matin, calendrier, compte et préférences. Ce tuto s’y trouve aussi, pour le revoir.' },
];

// ---------- Petit état partagé : tuto en cours et éléments à éclairer ----------
type Rect = { x: number; y: number; width: number; height: number };
const targets = new Map<string, { view: View | null; onActivate?: () => void }>();
let active = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Lance le tuto (au premier lancement, ou depuis le profil). */
export function startTour() {
  active = true;
  emit();
}

function endTour() {
  active = false;
  emit();
  AsyncStorage.setItem(TUTORIAL_KEY, 'true').catch(() => {});
  router.navigate('/');
}

/**
 * Élément que le tuto peut éclairer. onActivate le rend visible au moment de son étape
 * (par exemple en faisant défiler l'écran jusqu'à lui).
 */
export function TourTarget({ id, onActivate, style, children }: { id: string; onActivate?: () => void; style?: ViewStyle; children: ReactNode }) {
  const ref = useRef<View>(null);
  useEffect(() => {
    targets.set(id, { view: ref.current, onActivate });
    return () => { targets.delete(id); };
  }, [id, onActivate]);
  return <View ref={ref} style={style} collapsable={false}>{children}</View>;
}

function measure(id: string): Promise<Rect | null> {
  const view = targets.get(id)?.view;
  if (!view) return Promise.resolve(null);
  return new Promise((resolve) => view.measureInWindow((x, y, width, height) => resolve(width > 0 ? { x, y, width, height } : null)));
}

const PAD = 8;           // marge autour de l'élément éclairé
const SETTLE_MS = 450;   // le temps que l'onglet s'affiche ou que l'écran défile
const FRAME = 1000;      // bordure sombre autour du trou, plus large que l'écran
const SCRIM = 'rgba(8,5,24,0.78)';

/** Voile sombre, trou autour de l'élément de l'étape, bulle d'explication. À placer une fois, à la racine. */
export function TourOverlay() {
  const isActive = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => active);
  const [index, setIndex] = useState(0);
  // Mesure rattachée à son étape : en passant à la suivante, l'ancienne ne s'affiche plus
  const [measured, setMeasured] = useState<{ index: number; rect: Rect | null } | null>(null);
  const rect = measured?.index === index ? measured.rect : null;
  const { width: screenW, height: screenH } = useWindowDimensions();
  const step = STEPS[index];

  // À chaque étape : aller sur le bon onglet, montrer l'élément, puis le mesurer
  useEffect(() => {
    if (!isActive) return;
    let cancelled = false;
    router.navigate(step.route);
    const timers = [
      setTimeout(() => targets.get(step.target)?.onActivate?.(), SETTLE_MS),
      setTimeout(() => measure(step.target).then((r) => { if (!cancelled) setMeasured({ index, rect: r }); }), SETTLE_MS * 2),
    ];
    return () => { cancelled = true; timers.forEach(clearTimeout); };
  }, [isActive, step, index]);

  if (!isActive) return null;
  const finish = () => { setIndex(0); endTour(); };
  const last = index === STEPS.length - 1;
  // Trou autour de l'élément, gardé à l'intérieur de l'écran pour les éléments pleine largeur
  const hole = rect && (() => {
    const x = Math.max(4, rect.x - PAD);
    const right = Math.min(screenW - 4, rect.x + rect.width + PAD);
    return { x, y: rect.y - PAD, w: right - x, h: rect.height + PAD * 2 };
  })();
  // Bulle sous l'élément s'il est dans le haut de l'écran, au-dessus sinon ; au centre si rien n'est éclairé
  const bubbleStyle = !hole ? { top: screenH * 0.38 }
    : hole.y + hole.h < screenH * 0.55 ? { top: hole.y + hole.h + 14 }
      : { bottom: screenH - hole.y + 14 };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={finish}>
      {hole ? (
        <>
          <View style={[styles.frame, { left: hole.x - FRAME, top: hole.y - FRAME, width: hole.w + FRAME * 2, height: hole.h + FRAME * 2 }]} />
          <View pointerEvents="none" style={[styles.ring, { left: hole.x, top: hole.y, width: hole.w, height: hole.h }]} />
        </>
      ) : <View style={styles.scrim} />}

      <Animated.View key={index} entering={FadeIn.duration(250)} style={[styles.bubble, bubbleStyle]}>
        <Text style={styles.counter}>{index + 1} sur {STEPS.length}</Text>
        <Text style={styles.title}>{step.title}</Text>
        <Text style={styles.text}>{step.text}</Text>
        <View style={styles.row}>
          {last ? <View /> : (
            <Pressable onPress={finish} hitSlop={10} accessibilityRole="button">
              <Text style={styles.skip}>Passer</Text>
            </Pressable>
          )}
          <Button label={last ? 'C’est parti' : 'Suivant'} onPress={() => (last ? finish() : setIndex(index + 1))} />
        </View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: SCRIM },
  // overflow hidden : iOS dessine alors la bordure lui-même, au lieu de fabriquer une image géante
  frame: { position: 'absolute', borderWidth: FRAME, borderRadius: FRAME + Radius.card, borderColor: SCRIM, overflow: 'hidden' },
  ring: { position: 'absolute', borderRadius: Radius.card, borderWidth: 3, borderColor: Palette.sunFill },
  bubble: {
    position: 'absolute', left: 16, right: 16, padding: 20, gap: 6, borderRadius: Radius.card,
    backgroundColor: Palette.background,
  },
  counter: { color: Palette.textSecondary, fontSize: 14, fontWeight: '600' },
  title: { ...Type.heading },
  text: { color: Palette.text, fontSize: 16, lineHeight: 23 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  skip: { color: Palette.textSecondary, fontSize: 16, fontWeight: '600' },
});
