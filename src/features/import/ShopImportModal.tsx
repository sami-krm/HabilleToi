import { useEffect, useState } from 'react';
import { Modal } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { loadProfile } from '@/features/onboarding/profile';
import ShopImport from './ShopImport';

/** Import depuis une boutique, ouvert depuis le Dressing dans une fenêtre plein écran. */
export default function ShopImportModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [favoriteIds, setFavoriteIds] = useState<string[] | null>(null); // boutiques choisies au questionnaire

  useEffect(() => {
    if (visible) loadProfile().then((profile) => setFavoriteIds(profile?.shops ?? []));
  }, [visible]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {/* Rendu seulement quand la fenêtre est ouverte : l'état de l'import repart de zéro à chaque fois */}
      <SafeAreaProvider>
        {visible && favoriteIds && <ShopImport standalone shopIds={favoriteIds} onBack={onClose} onDone={onClose} />}
      </SafeAreaProvider>
    </Modal>
  );
}
