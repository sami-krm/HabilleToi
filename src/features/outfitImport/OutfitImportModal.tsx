import { MaterialCommunityIcons } from '@expo/vector-icons';
import { File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Button } from '@/components/Button';
import { Header } from '@/components/Header';
import ImageCropModal from '@/components/ImageCropModal';
import { ListRow } from '@/components/ListRow';
import Screen from '@/components/Screen';
import { COLOR_HEX, TYPE_LABELS } from '@/constants/clothing';
import { Palette, Radius } from '@/constants/theme';
import { isSubjectLiftAvailable, liftSubject } from '@/modules/subject-lift';
import { analyzeOutfitPhoto, cropPiece, cutoutPiece, isUsableMask, type DetectedPiece } from '@/services/outfitAI';
import { loadWardrobe, saveWardrobe } from '@/storage/wardrobeStorage';
import type { ClothingItem } from '@/types';

interface Props {
  visible: boolean;
  onClose: () => void;
  onImported: () => void;
}

interface Photo { uri: string; base64: string; mime: string; width: number; height: number }

interface Piece extends DetectedPiece {
  key: string;
  selected: boolean;
  shot: 'pending' | 'done' | 'failed';
  shotUri?: string;
  shotError?: string;
}


/** Import d'une photo de tenue : chaque pièce repérée devient un vêtement du dressing. */
export default function OutfitImportModal({ visible, onClose, onImported }: Props) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {/* Monté seulement quand la fenêtre est ouverte : tout repart de zéro à chaque fois */}
      {visible && <OutfitImport onClose={onClose} onImported={onImported} />}
    </Modal>
  );
}

function OutfitImport({ onClose, onImported }: Omit<Props, 'visible'>) {
  const [phase, setPhase] = useState<'pick' | 'analyzing' | 'review' | 'saving'>('pick');
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [pieces, setPieces] = useState<Piece[]>([]);
  const [error, setError] = useState('');
  const [toCrop, setToCrop] = useState<Photo | null>(null); // photo choisie, en attente du rognage
  const alive = useRef(true);
  // Remis à vrai à chaque montage : un rechargement de l'app ou le mode strict relance les effets
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  const patchPiece = (key: string, patch: Partial<Piece>) =>
    setPieces((list) => list.map((p) => (p.key === key ? { ...p, ...patch } : p)));

  /** Découpe chaque pièce dans la photo, sur le téléphone. */
  const cropAll = async (list: Piece[], source: Photo) => {
    for (const piece of list) {
      if (!alive.current) return;
      if (!piece.box && !piece.mask) { patchPiece(piece.key, { shot: 'failed', shotError: 'Position de la pièce inconnue : la photo entière sera utilisée.' }); continue; }
      try {
        // Contour exact si Gemini l'a donné, sinon simple rectangle autour de la pièce
        let uri: string;
        try {
          uri = piece.mask && isUsableMask(piece.mask, piece.box)
            ? cutoutPiece(source.base64, piece.mask)
            : await cropPiece(source.uri, source.width, source.height, piece.box!);
        } catch (e) {
          if (!piece.box) throw e;
          uri = await cropPiece(source.uri, source.width, source.height, piece.box);
        }
        // Sur iPhone (build de l'app, pas Expo Go) : on retire le fond autour de la pièce découpée
        if (isSubjectLiftAvailable()) uri = await liftSubject(uri).catch(() => uri);
        if (alive.current) patchPiece(piece.key, { shot: 'done', shotUri: uri });
      } catch (e) {
        if (alive.current) patchPiece(piece.key, { shot: 'failed', shotError: e instanceof Error ? e.message : undefined });
      }
    }
  };

  /** Relance le découpage d'une seule pièce. */
  const retryShot = (piece: Piece) => {
    if (!photo) return;
    patchPiece(piece.key, { shot: 'pending', shotError: undefined });
    cropAll([piece], photo);
  };

  const pick = async (source: 'camera' | 'library') => {
    setError('');
    const options: ImagePicker.ImagePickerOptions = { quality: 0.6, base64: true, mediaTypes: ['images'] };
    let result: ImagePicker.ImagePickerResult;
    try {
      if (source === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          Alert.alert('Caméra refusée', 'Autorise la caméra dans les réglages pour photographier ta tenue.');
          return;
        }
        result = await ImagePicker.launchCameraAsync(options);
      } else {
        result = await ImagePicker.launchImageLibraryAsync(options);
      }
    } catch {
      Alert.alert('Indisponible', 'Caméra indisponible (simulateur ?). Utilise la galerie.');
      return;
    }
    if (result.canceled || !result.assets[0]?.base64) return;

    const asset = result.assets[0];
    setToCrop({ uri: asset.uri, base64: asset.base64 ?? '', mime: asset.mimeType ?? 'image/jpeg', width: asset.width, height: asset.height });
  };

  /** Analyse la photo (rognée ou entière) et découpe chaque pièce repérée. */
  const analyze = async (chosen: Photo) => {
    setToCrop(null);
    setPhoto(chosen);
    setPhase('analyzing');
    try {
      const detected = await analyzeOutfitPhoto(chosen.base64, chosen.mime);
      if (!alive.current) return;
      if (detected.length === 0) {
        setError('Aucun vêtement repéré sur cette photo. Essaie une photo en pied, bien éclairée.');
        setPhase('pick');
        return;
      }
      const list = detected.map((d, i): Piece => ({ ...d, key: `${Date.now()}-${i}`, selected: true, shot: 'pending' }));
      setPieces(list);
      setPhase('review');
      cropAll(list, chosen);
    } catch (e) {
      if (!alive.current) return;
      setError(e instanceof Error ? e.message : 'Analyse impossible. Réessaie.');
      setPhase('pick');
    }
  };

  const save = async () => {
    if (!photo) return;
    const chosen = pieces.filter((p) => p.selected);
    setPhase('saving');
    try {
      const now = Date.now();
      const newItems: ClothingItem[] = chosen.map((p, i) => {
        const id = `${now}-${i}`;
        // Pièce découpée si elle est prête, sinon la photo de la tenue
        const source = p.shot === 'done' && p.shotUri ? p.shotUri : photo.uri;
        const extension = source.toLowerCase().split('?')[0].endsWith('.png') ? 'png' : 'jpg';
        const dest = new File(Paths.document, `${id}.${extension}`);
        new File(source).copy(dest);
        return {
          id, uri: dest.uri, type: p.type, color: p.colors[0], extraColors: p.colors.slice(1),
          styles: p.styles, pattern: p.pattern, clean: true,
        };
      });
      const wardrobe = await loadWardrobe();
      await saveWardrobe([...wardrobe, ...newItems]);
      onImported();
      Alert.alert('Ajouté au dressing', `${newItems.length} pièce${newItems.length > 1 ? 's ajoutées' : ' ajoutée'}.`);
      onClose();
    } catch {
      Alert.alert('Enregistrement impossible', 'Les pièces n’ont pas pu être ajoutées. Réessaie.');
      setPhase('review');
    }
  };

  const selectedCount = pieces.filter((p) => p.selected).length;
  const pendingShots = pieces.filter((p) => p.selected && p.shot === 'pending').length;

  return (
    <Screen>
      {phase === 'review' || phase === 'saving'
        ? <Header title={`${pieces.length} pièce${pieces.length > 1 ? 's trouvées' : ' trouvée'}`} subtitle="Décoche ce que tu ne veux pas ajouter" onClose={onClose} />
        : <Header title="Photo de tenue" subtitle="L’app repère chaque pièce et la découpe" onClose={onClose} />}

      <ImageCropModal
        uri={toCrop?.uri ?? null}
        cancelLabel="Photo entière"
        onCancel={() => { if (toCrop) analyze(toCrop); }}
        onDone={analyze}
      />

      {phase === 'pick' && (
        <>
          <ScrollView contentContainerStyle={styles.body}>
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <View>
              <ListRow icon="human-male-height" title="En pied" subtitle="De la tête aux chaussures, bras un peu écartés" />
              <ListRow icon="white-balance-sunny" title="En pleine lumière" subtitle="Face à une fenêtre, les couleurs sont justes" />
              <ListRow icon="wall" title="Devant un fond simple" subtitle="Un mur uni aide à bien séparer les vêtements" />
            </View>
          </ScrollView>
          <View style={styles.footer}>
            <Text style={styles.note}>La photo est envoyée à Gemini pour l’analyse.</Text>
            <Button label="Prendre une photo" icon="camera" onPress={() => pick('camera')} />
            <Button label="Choisir dans la galerie" icon="image-multiple" kind="soft" onPress={() => pick('library')} />
          </View>
        </>
      )}

      {phase === 'analyzing' && photo && (
        <View style={styles.analyzing}>
          <Image source={{ uri: photo.uri }} style={styles.analyzingPhoto} />
          <View style={styles.analyzingBadge}>
            <ActivityIndicator color={Palette.white} />
            <Text style={styles.analyzingText}>On repère les pièces de ta tenue…</Text>
          </View>
        </View>
      )}

      {(phase === 'review' || phase === 'saving') && (
        <>
          <ScrollView contentContainerStyle={styles.body}>
            <View style={styles.grid}>
              {pieces.map((p, i) => (
                <Animated.View key={p.key} entering={FadeIn.delay(i * 80)} style={styles.cell}>
                  <Pressable onPress={() => patchPiece(p.key, { selected: !p.selected })} style={!p.selected && styles.cardOff}
                    accessibilityRole="checkbox" accessibilityLabel={`${TYPE_LABELS[p.type]}, ${p.label}`} accessibilityState={{ checked: p.selected }}>
                    <View style={styles.shot}>
                      {p.shot === 'done' && p.shotUri
                        ? <Image source={{ uri: p.shotUri }} style={[styles.shotImg, styles.shotImgPadded]} resizeMode="contain" />
                        : <Image source={{ uri: photo?.uri }} style={[styles.shotImg, styles.shotBlur]} blurRadius={p.shot === 'pending' ? 12 : 0} />}
                      {p.shot === 'pending' && (
                        <View style={styles.shotOverlay}>
                          <ActivityIndicator color={Palette.white} />
                          <Text style={styles.shotOverlayText}>Découpage…</Text>
                        </View>
                      )}
                      <View style={[styles.check, p.selected && styles.checkOn]}>
                        {p.selected && <MaterialCommunityIcons name="check" size={16} color={Palette.white} />}
                      </View>
                    </View>
                    <Text style={styles.cardType}>{TYPE_LABELS[p.type]}</Text>
                    <View style={styles.cardMeta}>
                      {p.colors.map((c) => <View key={c} style={[styles.dot, { backgroundColor: COLOR_HEX[c] }]} />)}
                      <Text style={styles.cardLabel} numberOfLines={1}>{p.label}</Text>
                    </View>
                    {p.shot === 'failed' && (
                      <Pressable onPress={() => retryShot(p)} hitSlop={6}>
                        <Text style={styles.cardWarn} numberOfLines={3}>{p.shotError ?? 'Découpage impossible'}</Text>
                        <Text style={styles.retry}>Réessayer</Text>
                      </Pressable>
                    )}
                  </Pressable>
                </Animated.View>
              ))}
            </View>
          </ScrollView>
          <View style={styles.footer}>
            {pendingShots > 0 && <Text style={styles.note}>Encore {pendingShots} pièce{pendingShots > 1 ? 's' : ''} à découper…</Text>}
            <Button
              label={`Ajouter ${selectedCount} pièce${selectedCount > 1 ? 's' : ''} au dressing`}
              onPress={save}
              busy={phase === 'saving'}
              disabled={selectedCount === 0}
            />
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 32, gap: 16 },
  error: { color: Palette.danger, fontSize: 16, lineHeight: 22, fontWeight: '600' },

  analyzing: { flex: 1, paddingHorizontal: 20, paddingBottom: 32 },
  analyzingPhoto: { flex: 1, borderRadius: Radius.card, backgroundColor: Palette.surface },
  analyzingBadge: {
    position: 'absolute', alignSelf: 'center', bottom: 56, flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: 'rgba(14,10,36,0.78)', borderRadius: Radius.pill, paddingHorizontal: 18, paddingVertical: 12,
  },
  analyzingText: { color: Palette.white, fontSize: 16, fontWeight: '600' },

  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 20 },
  cell: { width: '48%' },
  cardOff: { opacity: 0.45 },
  shot: { aspectRatio: 1, borderRadius: Radius.tile, overflow: 'hidden', backgroundColor: Palette.studio },
  shotImg: { width: '100%', height: '100%' },
  shotImgPadded: { margin: '6%', width: '88%', height: '88%' },
  shotBlur: { opacity: 0.9 },
  shotOverlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: 'rgba(14,10,36,0.45)' },
  shotOverlayText: { color: Palette.white, fontSize: 14, fontWeight: '600' },
  check: {
    position: 'absolute', top: 8, right: 8, width: 28, height: 28, borderRadius: 14,
    borderWidth: 2, borderColor: Palette.white, backgroundColor: 'rgba(14,10,36,0.25)', alignItems: 'center', justifyContent: 'center',
  },
  checkOn: { backgroundColor: Palette.accentFill },
  cardType: { color: Palette.text, fontSize: 16, fontWeight: '700', marginTop: 8 },
  cardMeta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  cardLabel: { color: Palette.textSecondary, fontSize: 14, flexShrink: 1, marginLeft: 2 },
  cardWarn: { color: Palette.warning, fontSize: 14, lineHeight: 19, marginTop: 6 },
  retry: { color: Palette.accent, fontSize: 15, fontWeight: '700', marginTop: 4 },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 1, borderColor: Palette.hairline },

  footer: { paddingHorizontal: 20, paddingBottom: 28, paddingTop: 8, gap: 10 },
  note: { color: Palette.textSecondary, fontSize: 14, lineHeight: 19, textAlign: 'center' },
});
