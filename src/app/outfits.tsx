import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedSegmented } from '@/components/AnimatedSegmented';
import { Header } from '@/components/Header';
import Screen from '@/components/Screen';
import FavoritesView from '@/features/outfits/FavoritesView';
import HistoryView from '@/features/outfits/HistoryView';
import { TourTarget } from '@/features/tutorial/tour';

type Segment = 'favorites' | 'history';

const SEGMENTS: { key: Segment; label: string }[] = [
  { key: 'favorites', label: 'Favoris' },
  { key: 'history', label: 'Historique' },
];

/** Onglet « Mes tenues » : regroupe les favoris et l'historique des tenues portées. */
export default function OutfitsScreen() {
  const [segment, setSegment] = useState<Segment>('favorites');

  return (
    <Screen>
      <Header title="Mes tenues" />
      <View style={styles.segments}>
        <TourTarget id="outfits-tabs">
          <AnimatedSegmented options={SEGMENTS} value={segment} onChange={setSegment} />
        </TourTarget>
      </View>

      {/* Une seule vue montée à la fois : elle recharge ses données à chaque affichage */}
      {segment === 'favorites' ? <FavoritesView /> : <HistoryView />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  segments: { paddingHorizontal: 20, paddingBottom: 4 },
});
