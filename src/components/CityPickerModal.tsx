import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Modal, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Header } from '@/components/Header';
import { ListRow } from '@/components/ListRow';
import Screen from '@/components/Screen';
import { Palette, Radius } from '@/constants/theme';
import { searchCities, type SavedLocation } from '@/services/weatherService';

export default function CityPickerModal({ visible, onClose, onSelect }: {
  visible: boolean; onClose: () => void; onSelect: (location: SavedLocation | null) => void;
}) {
  const [query, setQuery] = useState('');
  const [cities, setCities] = useState<SavedLocation[]>([]);
  useEffect(() => {
    let active = true;
    if (query.trim().length < 2) {
      const timer = setTimeout(() => setCities([]), 0);
      return () => { active = false; clearTimeout(timer); };
    }
    const timer = setTimeout(() => searchCities(query).then((result) => { if (active) setCities(result); }).catch(() => { if (active) setCities([]); }), 300);
    return () => { active = false; clearTimeout(timer); };
  }, [query]);
  useEffect(() => {
    if (visible) return;
    const timer = setTimeout(() => setQuery(''), 0);
    return () => clearTimeout(timer);
  }, [visible]);
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <Screen>
        <Header title="Ta ville" onClose={onClose} />
        <View style={styles.search}>
          <MaterialCommunityIcons name="magnify" size={22} color={Palette.textSecondary} />
          <TextInput value={query} onChangeText={setQuery} placeholder="Paris, Lyon, Bruxelles…" placeholderTextColor={Palette.textSecondary} style={styles.input} autoFocus autoCorrect={false} />
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.list}>
          <ListRow icon="crosshairs-gps" title="Utiliser ma position" onPress={() => onSelect(null)} />
          {cities.map((city) => (
            <ListRow key={`${city.latitude}-${city.longitude}`} icon="map-marker-outline" title={city.name} onPress={() => onSelect(city)} />
          ))}
        </ScrollView>
      </Screen>
    </Modal>
  );
}

const styles = StyleSheet.create({
  search: {
    flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 20, paddingHorizontal: 16,
    borderRadius: Radius.tile, backgroundColor: Palette.surfaceRaised,
  },
  input: { flex: 1, minHeight: 52, fontSize: 17, color: Palette.text },
  list: { paddingHorizontal: 20, paddingVertical: 8 },
});
