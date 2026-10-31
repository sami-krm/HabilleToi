import { Text, VStack } from '@expo/ui/swift-ui';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import { containerBackground, font, foregroundStyle, padding } from '@expo/ui/swift-ui/modifiers';
import type { DailyOutfitWidgetProps } from './dailyOutfitTypes';

const DailyOutfitWidget = (props: DailyOutfitWidgetProps, environment: WidgetEnvironment) => {
  'widget';

  // Depuis iOS 17, un widget doit déclarer son fond, sinon il affiche « Please adopt containerBackground API »
  const background = containerBackground(
    { type: 'linearGradient', colors: ['#F4F0FF', '#DCD2FF'], startPoint: { x: 0, y: 0 }, endPoint: { x: 1, y: 1 } },
    'widget',
  );

  const title = 'Tenue du jour';
  const subtitle = props.outfit || 'Ouvre l’app pour composer ta tenue';
  const city = props.city ? `${props.city} · ${props.temperature}` : props.temperature;

  if (environment.widgetFamily === 'systemSmall') {
    return (
      <VStack modifiers={[padding({ all: 12 }), background]}>
        <Text modifiers={[font({ weight: 'bold', size: 16 }), foregroundStyle('#34275B')]}>{title}</Text>
        <Text modifiers={[font({ size: 12 }), foregroundStyle('#514778')]}>{city}</Text>
        <Text modifiers={[font({ size: 13 }), foregroundStyle('#34275B')]}>{subtitle}</Text>
      </VStack>
    );
  }

  return (
    <VStack modifiers={[padding({ all: 16 }), background]}>
      <Text modifiers={[font({ weight: 'bold', size: 18 }), foregroundStyle('#34275B')]}>{title}</Text>
      <Text modifiers={[font({ size: 13 }), foregroundStyle('#514778')]}>{city}</Text>
      <Text modifiers={[font({ size: 15 }), foregroundStyle('#34275B')]}>{subtitle}</Text>
    </VStack>
  );
};

export default createWidget('DailyOutfitWidget', DailyOutfitWidget);
