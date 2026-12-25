import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Palette } from '@/constants/theme';

/** Avancement de la valise ou du questionnaire. */
export function ProgressBar({ value, total, label }: { value: number; total: number; label?: string }) {
  const ratio = total ? value / total : 0;
  return (
    <View style={styles.track} accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: total, now: value }}>
      <Animated.View style={[styles.fill, { width: `${ratio * 100}%` }, ratio === 1 && styles.done]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 8, borderRadius: 4, backgroundColor: Palette.surfaceSelected, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: Palette.accentFill, transitionProperty: 'width', transitionDuration: 300 },
  done: { backgroundColor: Palette.success },
});
