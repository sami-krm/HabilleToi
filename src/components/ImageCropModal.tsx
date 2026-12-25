import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, Image, Modal, Pressable, StyleSheet, Text, View,
  type LayoutChangeEvent,
} from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Palette, Type } from '@/constants/theme';

export interface Rect { x: number; y: number; w: number; h: number }
type Grip = 'move' | 'tl' | 'tr' | 'bl' | 'br';

const MIN_SIZE = 48;   // plus petit cadre, en points à l'écran
const GRIP_ZONE = 36;  // distance à laquelle un coin se laisse attraper

/** Nouveau cadre après un glissement de (dx, dy) depuis `start`, sans sortir de l'image (bounds) ni passer sous MIN_SIZE. */
export function dragRect(start: Rect, grip: Grip, dx: number, dy: number, bounds: Rect): Rect {
  const right = bounds.x + bounds.w;
  const bottom = bounds.y + bounds.h;
  if (grip === 'move') {
    return {
      ...start,
      x: Math.min(Math.max(start.x + dx, bounds.x), right - start.w),
      y: Math.min(Math.max(start.y + dy, bounds.y), bottom - start.h),
    };
  }
  let { x, y } = start;
  let x2 = start.x + start.w;
  let y2 = start.y + start.h;
  if (grip === 'tl' || grip === 'bl') x = Math.min(Math.max(x + dx, bounds.x), x2 - MIN_SIZE);
  else x2 = Math.max(Math.min(x2 + dx, right), x + MIN_SIZE);
  if (grip === 'tl' || grip === 'tr') y = Math.min(Math.max(y + dy, bounds.y), y2 - MIN_SIZE);
  else y2 = Math.max(Math.min(y2 + dy, bottom), y + MIN_SIZE);
  return { x, y, w: x2 - x, h: y2 - y };
}

function gripAt(rect: Rect, px: number, py: number): Grip | null {
  const near = (ax: number, ay: number) => Math.abs(px - ax) < GRIP_ZONE && Math.abs(py - ay) < GRIP_ZONE;
  if (near(rect.x, rect.y)) return 'tl';
  if (near(rect.x + rect.w, rect.y)) return 'tr';
  if (near(rect.x, rect.y + rect.h)) return 'bl';
  if (near(rect.x + rect.w, rect.y + rect.h)) return 'br';
  const inside = px > rect.x && px < rect.x + rect.w && py > rect.y && py < rect.y + rect.h;
  return inside ? 'move' : null;
}

interface Props {
  /** Photo à rogner ; null : fenêtre fermée. */
  uri: string | null;
  onCancel: () => void;
  /** Photo rognée, avec ses dimensions et son contenu en base64 pour la reconnaissance. */
  onDone: (result: { uri: string; base64: string; mime: string; width: number; height: number }) => void;
  /** Texte du bouton de gauche (par défaut « Annuler »). */
  cancelLabel?: string;
}

/** Rognage libre d'une photo : on tire les coins ou on déplace le cadre. */
export default function ImageCropModal({ uri, onCancel, ...rest }: Props) {
  return (
    <Modal visible={uri !== null} animationType="slide" onRequestClose={onCancel}>
      {/* Monté pour chaque photo : le cadre repart de l'image entière */}
      {uri && <Cropper key={uri} uri={uri} onCancel={onCancel} {...rest} />}
    </Modal>
  );
}

const FULL: Rect = { x: 0, y: 0, w: 1, h: 1 };

function Cropper({ uri, onCancel, onDone, cancelLabel = 'Annuler' }: Omit<Props, 'uri'> & { uri: string }) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [area, setArea] = useState<{ width: number; height: number } | null>(null);
  // Cadre en fractions de l'image (0 à 1) : il ne dépend pas de la taille de l'écran
  const [crop, setCrop] = useState<Rect>(FULL);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Image.getSize(uri, (width, height) => setSize({ width, height }),
      () => Alert.alert('Photo illisible', 'Impossible d’ouvrir cette photo pour la rogner.'));
  }, [uri]);

  // Image affichée en entier dans la zone : échelle et position
  const scale = size && area ? Math.min(area.width / size.width, area.height / size.height) : 0;
  const bounds: Rect | null = size && area ? {
    w: size.width * scale, h: size.height * scale,
    x: (area.width - size.width * scale) / 2, y: (area.height - size.height * scale) / 2,
  } : null;
  const rect: Rect | null = bounds && {
    x: bounds.x + crop.x * bounds.w, y: bounds.y + crop.y * bounds.h, w: crop.w * bounds.w, h: crop.h * bounds.h,
  };

  // Cadre et coin attrapés au début du glissement
  const gesture = useSharedValue<{ grip: Grip; start: Rect; bounds: Rect } | null>(null);
  const pan = Gesture.Pan().runOnJS(true).minDistance(0)
    .onBegin((event) => {
      const grip = rect && gripAt(rect, event.x, event.y);
      gesture.value = rect && bounds && grip ? { grip, start: rect, bounds } : null;
    })
    .onUpdate((event) => {
      const g = gesture.value;
      if (!g) return;
      const r = dragRect(g.start, g.grip, event.translationX, event.translationY, g.bounds);
      setCrop({ x: (r.x - g.bounds.x) / g.bounds.w, y: (r.y - g.bounds.y) / g.bounds.h, w: r.w / g.bounds.w, h: r.h / g.bounds.h });
    })
    .onFinalize(() => {
      gesture.value = null;
    });

  const confirm = async () => {
    if (!size) return;
    setSaving(true);
    try {
      const originX = Math.round(crop.x * size.width);
      const originY = Math.round(crop.y * size.height);
      const context = ImageManipulator.manipulate(uri);
      context.crop({
        originX, originY,
        width: Math.min(size.width - originX, Math.round(crop.w * size.width)),
        height: Math.min(size.height - originY, Math.round(crop.h * size.height)),
      });
      const image = await context.renderAsync();
      // Un vêtement détouré (PNG) garde son fond transparent
      const png = uri.toLowerCase().split('?')[0].endsWith('.png');
      const result = await image.saveAsync({ format: png ? SaveFormat.PNG : SaveFormat.JPEG, compress: 0.9, base64: true });
      onDone({ uri: result.uri, base64: result.base64 ?? '', mime: png ? 'image/png' : 'image/jpeg', width: result.width, height: result.height });
    } catch (e) {
      Alert.alert('Rognage impossible', e instanceof Error ? e.message : 'Réessaie dans un instant.');
    } finally {
      setSaving(false);
    }
  };

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setArea({ width, height });
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    <SafeAreaProvider>
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <View style={styles.headerTexts}>
            <Text style={Type.heading} accessibilityRole="header">Rogner la photo</Text>
            <Text style={styles.hint}>Tire les coins ou le cadre.</Text>
          </View>
          {/* Toujours là, même invisible : son arrivée déplacerait la photo sous le doigt */}
          <Pressable onPress={() => setCrop(FULL)} disabled={crop === FULL} style={crop === FULL && styles.hidden} hitSlop={12} accessibilityRole="button">
            <Text style={styles.link}>Remettre à zéro</Text>
          </Pressable>
        </View>
        <GestureDetector gesture={pan}>
        <View style={styles.area} onLayout={onLayout}>
          {/* pointerEvents none partout : les positions du toucher restent mesurées dans la zone */}
          {bounds && (
            <View pointerEvents="none" style={[styles.photo, { left: bounds.x, top: bounds.y, width: bounds.w, height: bounds.h }]}>
              <Image source={{ uri }} style={StyleSheet.absoluteFill} />
            </View>
          )}
          {rect && bounds && (
            <>
              {/* Assombrit ce qui sera retiré */}
              <View pointerEvents="none" style={[styles.shade, { left: bounds.x, top: bounds.y, width: bounds.w, height: rect.y - bounds.y }]} />
              <View pointerEvents="none" style={[styles.shade, { left: bounds.x, top: rect.y + rect.h, width: bounds.w, height: bounds.y + bounds.h - rect.y - rect.h }]} />
              <View pointerEvents="none" style={[styles.shade, { left: bounds.x, top: rect.y, width: rect.x - bounds.x, height: rect.h }]} />
              <View pointerEvents="none" style={[styles.shade, { left: rect.x + rect.w, top: rect.y, width: bounds.x + bounds.w - rect.x - rect.w, height: rect.h }]} />
              <View pointerEvents="none" style={[styles.frame, { left: rect.x, top: rect.y, width: rect.w, height: rect.h }]}>
                <View style={[styles.corner, { left: -4, top: -4, borderLeftWidth: 4, borderTopWidth: 4 }]} />
                <View style={[styles.corner, { right: -4, top: -4, borderRightWidth: 4, borderTopWidth: 4 }]} />
                <View style={[styles.corner, { left: -4, bottom: -4, borderLeftWidth: 4, borderBottomWidth: 4 }]} />
                <View style={[styles.corner, { right: -4, bottom: -4, borderRightWidth: 4, borderBottomWidth: 4 }]} />
              </View>
            </>
          )}
          {!bounds && <ActivityIndicator pointerEvents="none" style={StyleSheet.absoluteFill} />}
        </View>
        </GestureDetector>
        <View style={styles.actions}>
          <Button label={cancelLabel} kind="soft" style={styles.action} onPress={onCancel} />
          <Button label="Rogner" style={styles.action} onPress={confirm} busy={saving} disabled={!size} />
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Palette.background },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 16 },
  headerTexts: { flex: 1, gap: 2 },
  hint: { color: Palette.textSecondary, fontSize: 15, lineHeight: 20 },
  link: { color: Palette.accent, fontSize: 16, fontWeight: '600' },
  hidden: { opacity: 0 },
  area: { flex: 1, marginHorizontal: 20 },
  photo: { position: 'absolute', backgroundColor: Palette.studio },
  shade: { position: 'absolute', backgroundColor: 'rgba(14,10,36,0.65)' },
  frame: { position: 'absolute', borderWidth: 1.5, borderColor: Palette.sunFill },
  corner: { position: 'absolute', width: 26, height: 26, borderColor: Palette.sunFill },
  actions: { flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingVertical: 14 },
  action: { flex: 1 },
});
