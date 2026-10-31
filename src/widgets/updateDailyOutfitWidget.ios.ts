import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Directory, File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import type { DailyOutfitWidgetInput, DailyOutfitWidgetProps } from './dailyOutfitTypes';

// Expo Go n'embarque pas le module natif ExpoWidgets.
const isExpoGo =
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

// Le widget est chargé une seule fois, et seulement quand on en a besoin.
// `undefined` = pas encore essayé, `null` = indisponible.
let widget: { updateSnapshot: (props: DailyOutfitWidgetProps) => void } | null | undefined;

function loadWidget() {
  if (widget !== undefined) return widget;

  if (isExpoGo) {
    widget = null;
    return widget;
  }

  try {
    // require paresseux : le module natif n'est cherché qu'à cet instant,
    // pas au démarrage de l'app (contrairement à un import en haut de fichier).
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    widget = require('./DailyOutfitWidget').default;
  } catch (error) {
    console.warn('Widget iOS indisponible :', error);
    widget = null;
  }
  return widget;
}

const PHOTO_SIZE = 240; // assez net pour le widget, assez léger pour sa mémoire limitée

const hash = (text: string) => [...text].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36);

/** Copie (réduite) les photos des tenues dans le dossier partagé avec le widget et efface les anciennes. */
async function sharePhotos(outfits: DailyOutfitWidgetInput['outfits']) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { widgetsDirectory } = require('expo-widgets') as typeof import('expo-widgets');
  if (!widgetsDirectory) return [];
  const folder = new Directory(widgetsDirectory, 'outfit-photos');
  if (!folder.exists) folder.create({ intermediates: true });
  const wanted = new Set<string>();
  const result: string[][] = [];
  for (const items of outfits) {
    const paths: string[] = [];
    for (const item of items) {
      // Le nom dépend aussi de la photo : une photo remplacée (fond retiré…) est recopiée
      const target = new File(folder, `${item.id.replace(/[^a-zA-Z0-9_-]/g, '')}-${hash(item.uri)}.png`);
      wanted.add(target.uri);
      try {
        if (!target.exists) {
          const context = ImageManipulator.manipulate(item.uri);
          context.resize({ width: PHOTO_SIZE });
          const saved = await (await context.renderAsync()).saveAsync({ format: SaveFormat.PNG });
          new File(saved.uri).move(target);
        }
        paths.push(target.uri);
      } catch (error) {
        console.warn('Photo du widget impossible :', error);
      }
    }
    if (paths.length) result.push(paths);
  }
  for (const entry of folder.list()) if (entry instanceof File && !wanted.has(entry.uri)) entry.delete();
  return result;
}

export async function updateDailyOutfitWidget(input: DailyOutfitWidgetInput) {
  try {
    const target = loadWidget();
    if (!target) return;
    const outfits = await sharePhotos(input.outfits);
    target.updateSnapshot({ city: input.city, temperature: input.temperature, weatherSymbol: input.weatherSymbol, outfits, index: 0 });
  } catch (error) {
    console.warn('Mise à jour du widget impossible :', error);
  }
}
