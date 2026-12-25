import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Palette } from '@/constants/theme';
import { TourTarget } from '@/features/tutorial/tour';

/** Bouton d'ajout d'un onglet : flottant au-dessus de la barre d'onglets, sous le pouce. */
export function FloatingAction({ label, tourId, onPress }: { label: string; tourId: string; onPress: () => void }) {
  return (
    <View style={styles.wrap}>
      <TourTarget id={tourId}>
        <Button label={label} icon="plus" onPress={onPress} style={styles.shadow} />
      </TourTarget>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', right: 20, bottom: 98 },
  shadow: { shadowColor: Palette.black, shadowOpacity: 0.28, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 6 },
});
