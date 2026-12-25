import { useRef } from 'react';
import { Platform } from 'react-native';

import { BottomSheet } from '@/components/BottomSheet';
import { ListRow } from '@/components/ListRow';
import type { IconName } from '@/services/weatherIcon';

export type AddMethod = 'camera' | 'library' | 'outfit' | 'shop';

const METHODS: { key: AddMethod; icon: IconName; title: string; subtitle: string }[] = [
  { key: 'camera', icon: 'camera-outline', title: 'Prendre un vêtement en photo', subtitle: 'À plat ou sur un cintre, c’est le plus net' },
  { key: 'library', icon: 'image-multiple-outline', title: 'Choisir dans mes photos', subtitle: 'Jusqu’à 10 vêtements d’un coup' },
  { key: 'outfit', icon: 'human-handsup', title: 'Partir d’une tenue entière', subtitle: 'Une photo de toi en pied : l’app sépare chaque pièce' },
  { key: 'shop', icon: 'storefront-outline', title: 'Retrouver un achat en ligne', subtitle: 'Zara, H&M, Zalando et les autres boutiques' },
];

/** Les quatre façons d'ajouter des vêtements. */
export function AddMethods({ onChoose }: { onChoose: (method: AddMethod) => void }) {
  return METHODS.map(({ key, ...row }) => <ListRow key={key} {...row} onPress={() => onChoose(key)} />);
}

/** Feuille du bouton « Ajouter », ouverte en bas de l'écran. */
export function AddClothesSheet({ visible, onClose, onChoose }: { visible: boolean; onClose: () => void; onChoose: (method: AddMethod) => void }) {
  // iOS refuse d'ouvrir l'appareil photo tant que la feuille se referme : on attend sa disparition
  const chosen = useRef<AddMethod | null>(null);
  const run = () => {
    const method = chosen.current;
    chosen.current = null;
    if (method) onChoose(method);
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} onDismiss={run} title="Ajouter au dressing">
      <AddMethods
        onChoose={(method) => {
          chosen.current = method;
          onClose();
          if (Platform.OS !== 'ios') run();
        }}
      />
    </BottomSheet>
  );
}
