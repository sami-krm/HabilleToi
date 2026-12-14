import AsyncStorage from '@react-native-async-storage/async-storage';
import { type Href, router } from 'expo-router';
import { type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View, type ViewStyle } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Palette } from '@/constants/theme';

const TUTORIAL_KEY = '@app/tutorial-seen';

/** Vrai si le tuto n'a encore jamais été vu sur ce téléphone. */
export async function shouldShowTutorial(): Promise<boolean> {
  try { return (await AsyncStorage.getItem(TUTORIAL_KEY)) === null; } catch { return false; }
}

// ---------- Étapes : un élément réel de chaque écran, éclairé pendant que le reste s'assombrit ----------
interface Step { route: Href; target: string; title: string; text: string }

const STEPS: Step[] = [
  { route: '/', target: 'home-weather', title: 'La météo du jour', text: 'Ta ville et la température. Touche « Ville » en haut pour en choisir une autre.' },
  { route: '/', target: 'home-hours', title: 'Heure par heure', text: 'Fais défiler pour voir la température et le risque de pluie des prochaines heures.' },
  { route: '/', target: 'home-actions', title: 'Raccourcis', text: 'Le styliste répond à tes questions, « Plus d’infos » détaille la pluie et le vent, et « Nouvelle série » propose d’autres tenues.' },
  { route: '/', target: 'home-outfit', title: 'Ta tenue du jour', text: 'Choisis le jour et l’occasion. Glisse la tenue à droite pour la garder, à gauche pour passer, et touche « Je la porte » quand tu l’as choisie.' },
  { route: '/wardrobe', target: 'wardrobe-actions', title: 'Remplis ton dressing', text: '« Photo » ou « Galerie » ajoute un vêtement : l’app reconnaît son type et ses couleurs. « Tenue » ajoute toutes les pièces d’une photo de toi, et « Importer » récupère tes achats en ligne.' },
  { route: '/wardrobe', target: 'wardrobe-tabs', title: 'Range par catégorie', text: 'Filtre ton dressing par type de vêtement. Touche une pièce pour la modifier ou la marquer lavée.' },
  { route: '/trip', target: 'trip-new', title: 'Ta valise en une minute', text: 'Indique ta destination et tes dates : l’app prépare une valise adaptée à la météo du séjour.' },
  { route: '/outfits', target: 'outfits-tabs', title: 'Mes tenues', text: 'Retrouve les tenues gardées en favori et l’historique de celles que tu as portées.' },
  { route: '/', target: 'home-profile', title: 'Ton profil', text: 'Rappel du matin, calendrier, compte et préférences. Tu peux revoir ce tuto depuis l’aide du profil.' },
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
          <View style={[styles.scrim, { left: 0, top: 0, width: screenW, height: Math.max(0, hole.y) }]} />
          <View style={[styles.scrim, { left: 0, top: hole.y + hole.h, width: screenW, bottom: 0 }]} />
          <View style={[styles.scrim, { left: 0, top: hole.y, width: Math.max(0, hole.x), height: hole.h }]} />
          <View style={[styles.scrim, { left: hole.x + hole.w, top: hole.y, right: 0, height: hole.h }]} />
          <View pointerEvents="none" style={[styles.ring, { left: hole.x, top: hole.y, width: hole.w, height: hole.h }]} />
        </>
      ) : <View style={[styles.scrim, StyleSheet.absoluteFill]} />}

      <Animated.View key={index} entering={FadeIn.duration(250)} style={[styles.bubble, bubbleStyle]}>
        <Text style={styles.counter}>{index + 1} / {STEPS.length}</Text>
        <Text style={styles.title}>{step.title}</Text>
        <Text style={styles.text}>{step.text}</Text>
        <View style={styles.row}>
          <Pressable onPress={finish} hitSlop={10}>
            <Text style={styles.skip}>{last ? '' : 'Passer'}</Text>
          </Pressable>
          <Pressable style={styles.next} onPress={() => (last ? finish() : setIndex(index + 1))}>
            <Text style={styles.nextText}>{last ? 'C’est parti !' : 'Suivant'}</Text>
          </Pressable>
        </View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { position: 'absolute', backgroundColor: 'rgba(8,5,24,0.78)' },
  ring: { position: 'absolute', borderRadius: 24, borderWidth: 2, borderColor: Palette.accent },
  bubble: {
    position: 'absolute', left: 16, right: 16, padding: 20, gap: 8, borderRadius: 24,
    backgroundColor: Palette.surface, borderWidth: 1, borderColor: Palette.border,
  },
  counter: { color: Palette.accent, fontSize: 13, fontWeight: '700' },
  title: { color: Palette.white, fontSize: 20, fontWeight: '700', letterSpacing: -0.3 },
  text: { color: Palette.textSecondary, fontSize: 15, lineHeight: 21 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  skip: { color: Palette.textSecondary, fontSize: 15, fontWeight: '600' },
  next: { backgroundColor: Palette.white, borderRadius: 999, paddingHorizontal: 22, paddingVertical: 12 },
  nextText: { color: Palette.black, fontSize: 15, fontWeight: '700' },
});
