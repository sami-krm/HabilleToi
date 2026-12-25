import { MaterialCommunityIcons } from '@expo/vector-icons';
import { File, Paths } from 'expo-file-system';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput,
  useWindowDimensions, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Screen from '@/components/Screen';
import ImageCropModal from '@/components/ImageCropModal';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { FloatingAction } from '@/components/FloatingAction';
import { Header, IconButton } from '@/components/Header';
import {
  COLOR_HEX, COLOR_ORDER, isAccessory, isJacket, STYLE_OPTIONS, TYPE_LABELS, TYPE_ORDER, TYPE_PLURALS,
} from '@/constants/clothing';
import { Palette, Radius, TabBarSpace } from '@/constants/theme';
import { askToSignIn } from '@/features/auth/askToSignIn';
import AuthScreen from '@/features/auth/AuthScreen';
import { TourTarget } from '@/features/tutorial/tour';
import ShopImportModal from '@/features/import/ShopImportModal';
import { AddClothesSheet, AddMethods, type AddMethod } from '@/features/wardrobe/AddClothes';
import { WardrobeStats } from '@/features/wardrobe/WardrobeStats';
import { useCloudSession } from '@/hooks/useCloudSession';
import { useWardrobe } from '@/hooks/useWardrobe';
import { useLifecycleLog } from '@/utils/lifecycleLog';
import { recognizeClothing } from '@/services/clothingRecognition';
import { isSubjectLiftAvailable, liftSubject } from '@/modules/subject-lift';
import { removeClothingBackground } from '@/services/backgroundRemoval';
import OutfitImportModal from '@/features/outfitImport/OutfitImportModal';
import { allColors, type ClothingItem, type ClothingType, type ColorName, type Style } from '@/types';

type Category = ClothingType | 'all';
type StateFilter = 'all' | 'clean' | 'dirty';

const MAX_COLORS = 3;
const COLUMNS = 3;
const GAP = 10;

export default function WardrobeScreen() {
  const { items, reload, addItem, removeItem, updateItem, setClean } = useWardrobe();
  useLifecycleLog('Dressing');
  // Sans compte, on peut regarder le dressing mais pas y ajouter de photos
  const session = useCloudSession();
  const [authOpen, setAuthOpen] = useState(false);
  const ifSignedIn = (action: () => void) => (session ? action() : askToSignIn(() => setAuthOpen(true)));

  // ----- Filtres et catégories -----
  const [category, setCategory] = useState<Category>('all');
  const [stateFilter, setStateFilter] = useState<StateFilter>('all');
  const [styleFilter, setStyleFilter] = useState<Style | null>(null);
  const [colorFilter, setColorFilter] = useState<ColorName | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  const activeFilterCount =
    (stateFilter !== 'all' ? 1 : 0) + (styleFilter ? 1 : 0) + (colorFilter ? 1 : 0);

  const resetFilters = () => {
    setCategory('all');
    setStateFilter('all');
    setStyleFilter(null);
    setColorFilter(null);
  };

  // Un vêtement passe-t-il les filtres actuels ? (withCategory=false : on ignore l'onglet, pour les compteurs)
  const matchesFilters = (item: ClothingItem, withCategory = true) => {
    if (withCategory && category !== 'all' && item.type !== category) return false;
    if (stateFilter === 'clean' && !item.clean) return false;
    if (stateFilter === 'dirty' && item.clean) return false;
    if (styleFilter && !item.styles.includes(styleFilter)) return false;
    if (colorFilter && !allColors(item).includes(colorFilter)) return false;
    return true;
  };

  const baseItems = items.filter((i) => matchesFilters(i, false));
  const visible = baseItems.filter((i) => category === 'all' || i.type === category);
  const countOf = (key: Category) =>
    key === 'all' ? baseItems.length : baseItems.filter((i) => i.type === key).length;

  // ----- Formulaire (ajout ou modification) : s'ouvre quand draftUri n'est pas null -----
  const [editingId, setEditingId] = useState<string | null>(null); // null = ajout d'un nouveau vêtement
  const [draftUri, setDraftUri] = useState<string | null>(null);
  const [type, setType] = useState<ClothingType>('tshirt');
  const [selColors, setSelColors] = useState<ColorName[]>(['noir']); // la 1re = couleur principale
  const [selStyles, setSelStyles] = useState<Style[]>(['casual']);
  const [pattern, setPattern] = useState<'uni' | 'motif'>('uni');
  const [priceText, setPriceText] = useState('');
  const [waterproof, setWaterproof] = useState(false);
  const [batchQueue, setBatchQueue] = useState<ImagePicker.ImagePickerAsset[]>([]);
  const [removingBackground, setRemovingBackground] = useState(false);
  const [cropping, setCropping] = useState(false);
  const [outfitImportOpen, setOutfitImportOpen] = useState(false);
  const [shopImportOpen, setShopImportOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const { width } = useWindowDimensions();

  // Reconnaissance automatique (uniquement à l'ajout)
  const [analyzing, setAnalyzing] = useState(false);
  const [aiApplied, setAiApplied] = useState(false);
  const [aiFailed, setAiFailed] = useState(false);
  const requestId = useRef(0); // ignore les réponses d'une photo abandonnée

  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  // Lance la reconnaissance et pré-remplit le formulaire avec la suggestion
  const runRecognition = async (base64: string, mimeType: string) => {
    const id = ++requestId.current;
    setAnalyzing(true);
    setAiApplied(false);
    setAiFailed(false);
    try {
      const s = await recognizeClothing(base64, mimeType);
      if (id !== requestId.current) return; // la fenêtre a été fermée ou une autre photo choisie
      if (s) {
        if (s.type) setType(s.type);
        if (s.colors) setSelColors(s.colors);
        if (s.pattern) setPattern(s.pattern);
        if (s.styles) setSelStyles(s.styles);
        setAiApplied(true);
      }
    } catch (e) {
      console.warn(e); // le message apparaît dans le terminal d'Expo
      if (id === requestId.current) setAiFailed(true);
    } finally {
      if (id === requestId.current) setAnalyzing(false);
    }
  };

  /** Prépare le formulaire pour une nouvelle photo et lance les analyses automatiques. */
  const startDraft = (asset: ImagePicker.ImagePickerAsset) => {
    setType('tshirt'); setSelColors(['noir']); setSelStyles(['casual']); setPattern('uni');
    setPriceText(''); setWaterproof(false);
    setAiApplied(false); setAiFailed(false);
    setDraftUri(asset.uri);
    if (asset.base64) runRecognition(asset.base64, asset.mimeType ?? 'image/jpeg');
  };

  const closeForm = () => {
    requestId.current++; // invalide une analyse en cours
    setAnalyzing(false);
    setEditingId(null);
    setDraftUri(null);
    setBatchQueue([]);
  };

  // Ouvre le formulaire pré-rempli avec un vêtement existant
  const openEdit = (item: ClothingItem) => {
    requestId.current++;
    setAnalyzing(false);
    setAiApplied(false);
    setAiFailed(false);
    setEditingId(item.id);
    setType(item.type);
    setSelColors(allColors(item));
    setSelStyles(item.styles);
    setPattern(item.pattern);
    setPriceText(item.price === undefined ? '' : String(item.price));
    setWaterproof(item.waterproof ?? false);
    setDraftUri(item.uri); // ouvre la fenêtre
  };

  // Prise de photo ou import galerie (nouveau vêtement)
  const pickImage = async (source: 'camera' | 'library') => {
    try {
      // base64: true : nécessaire pour envoyer l'image à la reconnaissance
      const options: ImagePicker.ImagePickerOptions = {
        quality: 0.4, allowsEditing: source === 'camera', aspect: [1, 1], base64: true,
      };
      let result: ImagePicker.ImagePickerResult;
      if (source === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert('Caméra refusée', 'Autorise la caméra dans les réglages pour photographier tes vêtements.');
          return;
        }
        result = await ImagePicker.launchCameraAsync(options);
      } else {
        // Le sélecteur de photos système ne demande pas de permission
        result = await ImagePicker.launchImageLibraryAsync({ ...options, mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 10 });
      }
      if (result.canceled) return;

      const [asset, ...rest] = result.assets;
      setBatchQueue(rest);

      // Réinitialise le formulaire avant d'ouvrir la fenêtre
      setEditingId(null);
      startDraft(asset);
    } catch {
      Alert.alert('Indisponible', 'Caméra indisponible (simulateur ?). Utilise la galerie.');
    }
  };

  const toggleStyle = (s: Style) =>
    setSelStyles((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]));

  // Ajoute ou retire une couleur (au moins une, au plus MAX_COLORS)
  const toggleColor = (c: ColorName) =>
    setSelColors((prev) => {
      if (prev.includes(c)) return prev.length > 1 ? prev.filter((x) => x !== c) : prev;
      return prev.length >= MAX_COLORS ? prev : [...prev, c];
    });

  const save = async () => {
    if (!draftUri) return;
    const fields = {
      type, pattern,
      price: priceText.trim() ? Number(priceText.replace(',', '.')) : undefined,
      waterproof: isJacket(type) ? waterproof : false,
      color: selColors[0],
      extraColors: selColors.slice(1),
      styles: selStyles.length > 0 ? selStyles : (['casual'] as Style[]),
    };

    // Modification d'un vêtement existant : la photo et l'état propre/sale ne changent pas
    if (editingId) {
      const current = items.find((item) => item.id === editingId);
      const patch: Partial<Omit<ClothingItem, 'id'>> = { ...fields };
      if (current && current.uri !== draftUri) {
        const dest = new File(Paths.document, `${editingId}-${Date.now()}.png`);
        new File(draftUri).copy(dest);
        patch.uri = dest.uri;
      }
      await updateItem(editingId, patch);
      if (current && patch.uri && current.uri.startsWith(Paths.document.uri)) {
        try { const previous = new File(current.uri); if (previous.exists) previous.delete(); } catch {}
      }
      closeForm();
      return;
    }

    // Nouveau vêtement
    const id = String(Date.now());

    // Copie la photo dans le stockage permanent de l'app (sinon le fichier temporaire peut disparaître)
    let uri = draftUri;
    try {
      const extension = draftUri.toLowerCase().split('?')[0].endsWith('.png') ? 'png' : 'jpg';
      const dest = new File(Paths.document, `${id}.${extension}`);
      new File(draftUri).copy(dest);
      uri = dest.uri;
    } catch {
      // En cas d'échec, on garde l'URI d'origine
    }

    const newItem: ClothingItem = { id, uri, clean: true, ...fields };
    await addItem(newItem);
    // Si les filtres cachaient le vêtement qu'on vient d'ajouter, on les efface pour qu'il soit visible
    if (!matchesFilters(newItem)) resetFilters();
    if (batchQueue.length > 0) {
      const [next, ...remaining] = batchQueue;
      setBatchQueue(remaining);
      startDraft(next);
    } else closeForm();
  };

  const applyBackgroundRemoval = async () => {
    if (!draftUri) return;
    setRemovingBackground(true);
    try {
      // Gratuit sur iPhone : détourage d'Apple ; sinon service en ligne (remove.bg)
      const lifted = isSubjectLiftAvailable() ? await liftSubject(draftUri).catch((e) => { console.warn('Détourage iPhone :', e); return null; }) : null;
      if (lifted) {
        setDraftUri(lifted);
        return;
      }
      const imageBase64 = await removeClothingBackground(draftUri);
      const result = new File(Paths.cache, `detoure-${Date.now()}.png`);
      result.create({ intermediates: true, overwrite: true });
      result.write(imageBase64, { encoding: 'base64' });
      setDraftUri(result.uri);
      if (!editingId && !aiApplied) runRecognition(imageBase64, 'image/png');
    } catch (error) {
      Alert.alert('Détourage impossible', error instanceof Error ? error.message : 'Réessaie dans un instant.');
    } finally {
      setRemovingBackground(false);
    }
  };

  // Suppression (avec confirmation) + effacement de la photo stockée par l'app
  const confirmDelete = () => {
    const item = items.find((i) => i.id === editingId);
    if (!item) return;
    Alert.alert(
      'Supprimer ce vêtement ?',
      `${TYPE_LABELS[item.type]} · ${item.color}\nCette action est définitive.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            await removeItem(item.id);
            try {
              // On ne supprime que les photos copiées dans le stockage de l'app
              if (item.uri.startsWith(Paths.document.uri)) {
                const file = new File(item.uri);
                if (file.exists) file.delete();
              }
            } catch {
              // fichier déjà absent ou non supprimable : sans conséquence
            }
            closeForm();
          },
        },
      ],
    );
  };

  const add = (method: AddMethod) => ifSignedIn(() => {
    if (method === 'outfit') setOutfitImportOpen(true);
    else if (method === 'shop') setShopImportOpen(true);
    else pickImage(method);
  });

  const toggleClean = (item: ClothingItem) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setClean([item.id], !item.clean);
  };

  const dirty = items.filter((item) => !item.clean);
  const editing = items.find((item) => item.id === editingId);
  const cardWidth = (width - 40 - GAP * (COLUMNS - 1)) / COLUMNS;
  const plural = (n: number) => (n > 1 ? 's' : '');

  // En-tête de la liste : il défile avec les vêtements
  const listHeader = (
    <View style={styles.listHeader}>
      <Header
        title="Dressing"
        subtitle={`${items.length} pièce${plural(items.length)}${dirty.length ? `, ${dirty.length} à laver` : ''}`}
      >
        {items.length > 0 && (
          <>
            <IconButton icon={activeFilterCount > 0 ? 'filter-check' : 'filter-variant'} label="Filtrer par occasion ou couleur" onPress={() => setShowFilters((s) => !s)} />
            <IconButton icon="chart-donut" label="Statistiques du dressing" onPress={() => setStatsOpen(true)} />
          </>
        )}
      </Header>

      {/* Catégories : seulement celles qui contiennent des vêtements */}
      {items.length > 0 && (
        <TourTarget id="wardrobe-tabs">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
            <Chip label="Tout" count={stateFilter === 'dirty' ? items.length : countOf('all')} active={category === 'all' && stateFilter !== 'dirty'} onPress={() => { setCategory('all'); setStateFilter('all'); }} />
            {dirty.length > 0 && (
              <Chip label="À laver" icon="washing-machine" count={dirty.length} active={stateFilter === 'dirty'} onPress={() => { setCategory('all'); setStateFilter('dirty'); }} />
            )}
            {TYPE_ORDER.filter((key) => items.some((item) => item.type === key)).map((key) => (
              <Chip key={key} label={TYPE_PLURALS[key]} count={countOf(key)} active={category === key} onPress={() => setCategory(category === key ? 'all' : key)} />
            ))}
          </ScrollView>
        </TourTarget>
      )}

      {/* Lessive faite : tout redevient propre d'un geste */}
      {stateFilter === 'dirty' && dirty.length > 0 && (
        <Button
          label={dirty.length > 1 ? `Les ${dirty.length} sont propres` : 'Elle est propre'}
          icon="check"
          kind="soft"
          onPress={() => { setClean(dirty.map((item) => item.id), true); setStateFilter('all'); }}
          style={styles.washed}
        />
      )}

      {showFilters && (
        <View style={styles.panel}>
          <Text style={styles.label}>Occasion</Text>
          <View style={styles.chips}>
            {STYLE_OPTIONS.map((s) => (
              <Chip key={s.key} label={s.label} active={styleFilter === s.key} onPress={() => setStyleFilter((cur) => (cur === s.key ? null : s.key))} />
            ))}
          </View>
          <Text style={styles.label}>Couleur</Text>
          <View style={styles.swatches}>
            {COLOR_ORDER.map((c) => (
              <Pressable
                key={c}
                onPress={() => setColorFilter((cur) => (cur === c ? null : c))} // retoucher la couleur la désélectionne
                style={styles.swatchWrap}
                accessibilityRole="button"
                accessibilityLabel={c}
                accessibilityState={{ selected: colorFilter === c }}
              >
                <View style={[styles.swatch, { backgroundColor: COLOR_HEX[c] }, colorFilter === c && styles.swatchActive]} />
                <Text style={styles.swatchLabel}>{c}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </View>
  );

  return (
    <Screen>
      <FlatList
        data={visible}
        ListHeaderComponent={listHeader}
        keyExtractor={(i) => i.id}
        numColumns={COLUMNS}
        columnWrapperStyle={styles.row}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          items.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>Commence par ce que tu portes le plus : cinq ou six pièces suffisent pour une première tenue.</Text>
              <TourTarget id="wardrobe-add"><AddMethods onChoose={add} /></TourTarget>
            </View>
          ) : (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>Aucun vêtement ne correspond à ces filtres.</Text>
              <Button label="Tout afficher" kind="soft" onPress={resetFilters} style={styles.reset} />
            </View>
          )
        }
        renderItem={({ item }) => (
          <Pressable
            style={({ pressed }) => [{ width: cardWidth }, pressed && styles.pressed]}
            onPress={() => openEdit(item)}
            onLongPress={() => toggleClean(item)}
            accessibilityRole="button"
            accessibilityLabel={`${TYPE_LABELS[item.type]} ${allColors(item).join(' et ')}${item.clean ? '' : ', à laver'}`}
            accessibilityHint={item.clean ? 'Appui long : à laver' : 'Appui long : propre'}
          >
            <View style={styles.tile}>
              <Image source={{ uri: item.uri }} style={[styles.photo, !item.clean && stateFilter !== 'dirty' && styles.photoDirty]} resizeMode="contain" />
              {!item.clean && (
                <View style={styles.dirtyTag}>
                  <MaterialCommunityIcons name="washing-machine" size={16} color={Palette.onInk} />
                </View>
              )}
            </View>
            <Text style={styles.cardLabel} numberOfLines={1}>{TYPE_LABELS[item.type]}</Text>
          </Pressable>
        )}
      />

      {items.length > 0 && (
        <FloatingAction label="Ajouter" tourId="wardrobe-add" onPress={() => setAdding(true)} />
      )}

      <AddClothesSheet visible={adding} onClose={() => setAdding(false)} onChoose={add} />
      <WardrobeStats visible={statsOpen} onClose={() => setStatsOpen(false)} items={items} />
      <OutfitImportModal visible={outfitImportOpen} onClose={() => setOutfitImportOpen(false)} onImported={reload} />
      <ShopImportModal visible={shopImportOpen} onClose={() => { setShopImportOpen(false); reload(); }} />

      <Modal visible={authOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setAuthOpen(false)}>
        {authOpen && (
          <AuthScreen
            initialMode="login"
            onDone={() => { setAuthOpen(false); reload(); }}
            onSkip={() => setAuthOpen(false)}
          />
        )}
      </Modal>

      {/* Fiche d'un vêtement : ajout ou modification */}
      <Modal visible={draftUri !== null} animationType="slide" presentationStyle="pageSheet" onRequestClose={closeForm}>
        <Screen>
          <Header
            title={editingId ? TYPE_LABELS[type] : 'Nouveau vêtement'}
            subtitle={!editingId && batchQueue.length ? `Encore ${batchQueue.length} photo${plural(batchQueue.length)} après celle-ci` : undefined}
            onClose={closeForm}
          />
          <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
            {draftUri && (
              <View style={styles.preview}>
                <Image source={{ uri: draftUri }} style={styles.photo} resizeMode="contain" />
              </View>
            )}
            <View style={styles.photoActions}>
              <Button label="Rogner" icon="crop" kind="soft" onPress={() => setCropping(true)} disabled={removingBackground || !draftUri} style={styles.half} />
              <Button label="Retirer le fond" icon="image-filter-center-focus-strong-outline" kind="soft" onPress={applyBackgroundRemoval} busy={removingBackground} disabled={!draftUri} style={styles.half} />
            </View>
            <ImageCropModal
              uri={cropping ? draftUri : null}
              onCancel={() => setCropping(false)}
              onDone={({ uri, base64, mime }) => {
                setCropping(false);
                setDraftUri(uri);
                // Nouveau vêtement pas encore reconnu : la photo recadrée est mieux analysée
                if (!editingId && !aiApplied && base64) runRecognition(base64, mime);
              }}
            />
            {!isSubjectLiftAvailable() && (
              <Text style={styles.hint}>Pour retirer le fond, la photo est envoyée au service de détourage. Il faut être connecté à ton compte.</Text>
            )}

            {/* Reconnaissance automatique (ajout uniquement) */}
            {(analyzing || aiApplied || aiFailed) && (
              <View style={styles.banner}>
                {analyzing
                  ? <ActivityIndicator size="small" color={Palette.accent} />
                  : <MaterialCommunityIcons name={aiApplied ? 'creation' : 'pencil-outline'} size={20} color={Palette.accent} />}
                <Text style={styles.bannerText}>
                  {analyzing ? 'L’app reconnaît ton vêtement…' : aiApplied ? 'Rempli automatiquement : corrige si besoin.' : 'Vêtement non reconnu : remplis la fiche à la main.'}
                </Text>
              </View>
            )}

            {editing && (
              <>
                <Text style={styles.label}>État</Text>
                <View style={styles.chips}>
                  <Chip label="Propre" icon="check" active={editing.clean} onPress={() => setClean([editing.id], true)} />
                  <Chip label="À laver" icon="washing-machine" active={!editing.clean} onPress={() => setClean([editing.id], false)} />
                </View>
              </>
            )}

            <Text style={styles.label}>Vêtement</Text>
            <View style={styles.chips}>
              {TYPE_ORDER.filter((t) => !isAccessory(t)).map((t) => <Chip key={t} label={TYPE_LABELS[t]} active={type === t} onPress={() => setType(t)} />)}
            </View>
            <Text style={styles.label}>ou accessoire</Text>
            <View style={styles.chips}>
              {TYPE_ORDER.filter(isAccessory).map((t) => <Chip key={t} label={TYPE_LABELS[t]} active={type === t} onPress={() => setType(t)} />)}
            </View>
            {isJacket(type) && (
              <View style={styles.chips}>
                <Chip label="Imperméable" icon="umbrella-outline" active={waterproof} onPress={() => setWaterproof((value) => !value)} />
              </View>
            )}

            <Text style={styles.label}>Couleurs</Text>
            <Text style={styles.hint}>Jusqu’à {MAX_COLORS}, en commençant par la principale.</Text>
            <View style={styles.swatches}>
              {COLOR_ORDER.map((c) => {
                const rank = selColors.indexOf(c); // -1 si non sélectionnée
                return (
                  <Pressable key={c} onPress={() => toggleColor(c)} style={styles.swatchWrap} accessibilityRole="button" accessibilityLabel={c} accessibilityState={{ selected: rank >= 0 }}>
                    <View>
                      <View style={[styles.swatch, { backgroundColor: COLOR_HEX[c] }, rank >= 0 && styles.swatchActive]} />
                      {rank >= 0 && (
                        <View style={styles.badge}>
                          <Text style={styles.badgeText}>{rank + 1}</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.swatchLabel}>{c}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>Je le porte pour</Text>
            <View style={styles.chips}>
              {STYLE_OPTIONS.map((s) => (
                <Chip key={s.key} label={s.label} active={selStyles.includes(s.key)} onPress={() => toggleStyle(s.key)} />
              ))}
            </View>

            <Text style={styles.label}>Motif</Text>
            <View style={styles.chips}>
              <Chip label="Uni" active={pattern === 'uni'} onPress={() => setPattern('uni')} />
              <Chip label="À motifs" active={pattern === 'motif'} onPress={() => setPattern('motif')} />
            </View>

            <Text style={styles.label}>Prix payé, si tu veux suivre son coût par port</Text>
            <TextInput style={styles.formInput} keyboardType="decimal-pad" value={priceText} onChangeText={setPriceText} placeholder="0,00 €" placeholderTextColor={Palette.textSecondary} />

            {/* Suppression : uniquement en modification */}
            {editingId && <Button label="Supprimer ce vêtement" icon="trash-can-outline" kind="danger" onPress={confirmDelete} />}
          </ScrollView>
          <SafeAreaView edges={['bottom']} style={styles.formFooter}>
            <Button label="Enregistrer" onPress={save} />
          </SafeAreaView>
        </Screen>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  half: { flex: 1, paddingHorizontal: 12 },
  list: { paddingHorizontal: 20, paddingBottom: TabBarSpace + 60 },
  listHeader: { marginHorizontal: -20, paddingBottom: 16 },
  row: { gap: GAP, marginBottom: 16 },
  tabs: { gap: 8, paddingHorizontal: 20 },
  washed: { marginHorizontal: 20, marginTop: 14 },
  panel: { marginHorizontal: 20, marginTop: 14, padding: 16, gap: 10, borderRadius: Radius.card, backgroundColor: Palette.surface },

  pressed: { opacity: 0.7 },
  tile: { aspectRatio: 0.86, borderRadius: Radius.tile, padding: 8, backgroundColor: Palette.studio },
  photo: { flex: 1 },
  photoDirty: { opacity: 0.35 },
  dirtyTag: {
    position: 'absolute', top: 8, right: 8, width: 28, height: 28, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center', backgroundColor: Palette.ink,
  },
  cardLabel: { color: Palette.text, fontSize: 14, fontWeight: '500', marginTop: 6, textAlign: 'center' },

  empty: { gap: 8 },
  emptyText: { color: Palette.textSecondary, fontSize: 16, lineHeight: 23, marginBottom: 4 },
  reset: { alignSelf: 'flex-start' },

  form: { paddingHorizontal: 20, paddingBottom: 28, gap: 10 },
  formFooter: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 8 },
  preview: { height: 280, padding: 18, borderRadius: Radius.card, backgroundColor: Palette.studio },
  photoActions: { flexDirection: 'row', gap: 10 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: Radius.tile, backgroundColor: Palette.accentSoft },
  bannerText: { flex: 1, color: Palette.text, fontSize: 15, lineHeight: 20 },
  label: { color: Palette.text, fontSize: 16, fontWeight: '700', marginTop: 10 },
  hint: { color: Palette.textSecondary, fontSize: 14, lineHeight: 19 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  swatchWrap: { alignItems: 'center', gap: 4, width: 52 },
  swatch: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: Palette.hairline },
  swatchActive: { borderWidth: 3, borderColor: Palette.accent },
  swatchLabel: { color: Palette.textSecondary, fontSize: 13 },
  badge: {
    position: 'absolute', top: -4, right: -6, width: 20, height: 20, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center', backgroundColor: Palette.accentFill,
  },
  badgeText: { color: Palette.onAccent, fontSize: 12, fontWeight: '700' },
  formInput: { minHeight: 52, borderRadius: Radius.tile, paddingHorizontal: 16, fontSize: 17, color: Palette.text, backgroundColor: Palette.surfaceRaised },
});
