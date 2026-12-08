import type { ReactNode } from 'react';
import { type Animated, Image, type ImageSourcePropType, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import AuroraBackground from '@/components/AuroraBackground';
import { Palette } from '@/constants/theme';

/** Écran sombre avec le dégradé violet derrière le contenu. */
interface Props {
  children: ReactNode;
  variant?: 'hero' | 'soft';
  scrollY?: Animated.Value;
  /** Image de fond (légèrement floutée), posée sur le ciel. */
  backgroundImage?: ImageSourcePropType;
}

export default function AuroraScreen({ children, variant, scrollY, backgroundImage }: Props) {
  return (
    // Fournisseur local : une fenêtre Modal ne reçoit pas les marges de l'écran principal
    <SafeAreaProvider style={styles.root}>
      <AuroraBackground variant={variant} scrollY={scrollY} />
      {backgroundImage && (
        <>
          <Image source={backgroundImage} style={StyleSheet.absoluteFill} resizeMode="cover" blurRadius={6} />
          {/* Voile qui fonce le bas de l'image pour garder le texte lisible */}
          <View style={[StyleSheet.absoluteFill, styles.veil]} pointerEvents="none" />
        </>
      )}
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>{children}</SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Palette.background },
  safe: { flex: 1 },
  veil: { experimental_backgroundImage: 'linear-gradient(180deg, rgba(14,10,36,0.2) 0%, rgba(14,10,36,0.35) 45%, rgba(14,10,36,0.92) 100%)' },
});
