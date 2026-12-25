import { Button, HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  aspectRatio, background, buttonStyle, clipShape, containerBackground, fixedSize, font, foregroundStyle, frame, lineLimit,
  minimumScaleFactor, multilineTextAlignment, padding, resizable, shapes,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import type { DailyOutfitWidgetProps } from './dailyOutfitTypes';

const DailyOutfitWidget = (props: DailyOutfitWidgetProps, environment: WidgetEnvironment) => {
  'widget';

  // Tout doit être déclaré ici : le widget ne voit rien d'autre que cette fonction
  const small = environment.widgetFamily === 'systemSmall';
  const outfits = props.outfits ?? [];
  const photos = outfits.length ? outfits[(props.index ?? 0) % outfits.length].slice(0, 4) : [];
  const photoSize = small ? 40 : 64;
  // Mêmes couleurs que la carte de tenue de l'app : fond clair, pour que les vêtements sombres restent visibles
  const ink = '#0E0A24';
  const sun = '#FFB347';
  const violet = '#5B34D6';
  // Depuis iOS 17, un widget doit déclarer son fond, sinon il affiche « Please adopt containerBackground API »
  const widgetBackground = containerBackground('#EDEDF1', 'widget');
  const nextOutfit = () => ({ ...props, index: ((props.index ?? 0) + 1) % Math.max(1, outfits.length) });

  // Petit widget : peu de place, donc infos en pastilles, photos serrées en grille et marges d'iOS seulement
  if (small) {
    const pill = [padding({ horizontal: 7, vertical: 3 }), background('#FFFFFF', shapes.capsule())];
    const rows = [photos.slice(0, 2), photos.slice(2, 4)].filter((row) => row.length);
    const photoHeight = rows.length > 1 ? 42 : 70;
    return (
      <VStack spacing={4} modifiers={[widgetBackground]}>
        <HStack spacing={4}>
          <Text modifiers={[font({ weight: 'bold', size: 12 }), foregroundStyle(ink), lineLimit(1), minimumScaleFactor(0.6), ...pill]}>
            {props.city || 'HabilleToi'}
          </Text>
          <Spacer minLength={0} />
          <HStack spacing={3} modifiers={[fixedSize(), ...pill]}>
            <Image systemName={(props.weatherSymbol || 'cloud.sun.fill') as 'cloud.sun.fill'} size={11} color={ink} />
            <Text modifiers={[font({ weight: 'bold', size: 12 }), foregroundStyle(ink)]}>{props.temperature}</Text>
          </HStack>
        </HStack>

        {rows.length ? (
          <VStack spacing={-6} modifiers={[frame({ maxWidth: 1000, maxHeight: 1000 })]}>
            {rows.map((row) => (
              <HStack key={row.join()} spacing={-4}>
                {row.map((uri) => (
                  <Image
                    key={uri}
                    uiImage={uri}
                    modifiers={[resizable(), aspectRatio({ contentMode: 'fit' }), frame({ width: 66, height: photoHeight })]}
                  />
                ))}
              </HStack>
            ))}
          </VStack>
        ) : (
          <VStack spacing={4} modifiers={[frame({ maxWidth: 1000, maxHeight: 1000 })]}>
            <Image systemName="plus" size={18} color={violet} />
            <Text modifiers={[font({ weight: 'semibold', size: 13 }), foregroundStyle(ink), multilineTextAlignment('center')]}>
              Ajouter la tenue du jour
            </Text>
          </VStack>
        )}

        <HStack spacing={4}>
          <Text modifiers={[font({ size: 12 }), foregroundStyle(ink), lineLimit(1), minimumScaleFactor(0.7)]}>Ma tenue du jour</Text>
          <Spacer minLength={0} />
          <Button target="next-outfit" onPress={nextOutfit} modifiers={[buttonStyle('plain')]}>
            <Image
              systemName="arrow.counterclockwise"
              size={12}
              color={ink}
              modifiers={[frame({ width: 28, height: 28 }), background(sun), clipShape('circle')]}
            />
          </Button>
        </HStack>
      </VStack>
    );
  }

  return (
    <VStack
      spacing={0}
      modifiers={[
        padding({ all: 16 }),
        widgetBackground,
      ]}>
      <HStack spacing={4}>
        <Text modifiers={[font({ weight: 'bold', size: small ? 15 : 17 }), foregroundStyle(ink), lineLimit(1), minimumScaleFactor(0.7)]}>
          {props.city || 'HabilleToi'}
        </Text>
        <Spacer />
        <Image systemName={(props.weatherSymbol || 'cloud.sun.fill') as 'cloud.sun.fill'} size={small ? 13 : 15} color={ink} />
        <Text modifiers={[font({ weight: 'bold', size: small ? 15 : 17 }), foregroundStyle(ink)]}>{props.temperature}</Text>
      </HStack>

      <Spacer />
      {photos.length ? (
        <HStack spacing={small ? 4 : 8}>
          {photos.map((uri) => (
            <Image
              key={uri}
              uiImage={uri}
              modifiers={[resizable(), aspectRatio({ contentMode: 'fit' }), frame({ width: photoSize, height: photoSize })]}
            />
          ))}
        </HStack>
      ) : (
        <VStack spacing={6}>
          <Image systemName="plus" size={22} color={violet} />
          <Text modifiers={[font({ weight: 'semibold', size: small ? 14 : 16 }), foregroundStyle(ink), multilineTextAlignment('center')]}>
            Ajouter la tenue du jour
          </Text>
        </VStack>
      )}
      <Spacer />

      <HStack>
        <Text modifiers={[font({ size: small ? 13 : 15 }), foregroundStyle(ink), lineLimit(1)]}>Ma tenue du jour</Text>
        <Spacer />
        {/* Passe à la tenue suivante, préparée par l'app : marche même app fermée */}
        <Button
          target="next-outfit"
          onPress={nextOutfit}
          modifiers={[buttonStyle('plain')]}>
          <Image
            systemName="arrow.counterclockwise"
            size={small ? 15 : 17}
            color={ink}
            modifiers={[frame({ width: small ? 36 : 40, height: small ? 36 : 40 }), background(sun), clipShape('circle')]}
          />
        </Button>
      </HStack>
    </VStack>
  );
};

export default createWidget('DailyOutfitWidget', DailyOutfitWidget);
