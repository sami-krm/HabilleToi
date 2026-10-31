import AsyncStorage from '@react-native-async-storage/async-storage';
import { File, Paths } from 'expo-file-system';
import { currentDocumentUri } from '@/storage/localFiles';
import type { ClothingItem } from '@/types';

export interface Backup { format: 'tenue-du-jour'; version: 1; createdAt: string; storage: [string, string][]; photos: Record<string, string> }

export async function restoreBackupString(serialized: string): Promise<number> {
  const backup = JSON.parse(serialized) as Partial<Backup>;
  if (backup.format !== 'tenue-du-jour' || backup.version !== 1 || !Array.isArray(backup.storage)) {
    throw new Error('Ce fichier ne ressemble pas à une sauvegarde HabilleToi.');
  }
  const photoUris = new Map<string, string>();
  for (const [id, base64] of Object.entries(backup.photos ?? {})) {
    const image = new File(Paths.document, `restored-${id.replace(/[^a-zA-Z0-9_-]/g, '')}.jpg`);
    image.create({ intermediates: true, overwrite: true });
    image.write(base64, { encoding: 'base64' });
    photoUris.set(id, image.uri);
  }
  const values = backup.storage.map(([key, value]) => {
    if (!value) return [key, value] as [string, string];
    if (key === '@wardrobe/items') {
      const items = JSON.parse(value) as ClothingItem[];
      return [key, JSON.stringify(items.map((item) => ({ ...item, uri: photoUris.get(item.id) ?? item.uri })))] as [string, string];
    }
    if (key === 'profile' && photoUris.has('profile-avatar')) {
      return [key, JSON.stringify({ ...JSON.parse(value), avatar: photoUris.get('profile-avatar') })] as [string, string];
    }
    return [key, value] as [string, string];
  });
  await AsyncStorage.multiSet(values);
  return values.length;
}

export async function clearUserData(): Promise<void> {
  const keys = await AsyncStorage.getAllKeys();
  const items = await AsyncStorage.getItem('@wardrobe/items');
  if (items) {
    for (const item of JSON.parse(items) as ClothingItem[]) {
      try { const uri = currentDocumentUri(item.uri); if (uri.startsWith(Paths.document.uri)) { const image = new File(uri); if (image.exists) image.delete(); } } catch {}
    }
  }
  try {
    const profile = await AsyncStorage.getItem('profile');
    const avatar = profile ? (JSON.parse(profile) as { avatar?: string }).avatar : undefined;
    const uri = avatar && currentDocumentUri(avatar);
    if (uri?.startsWith(Paths.document.uri)) { const image = new File(uri); if (image.exists) image.delete(); }
  } catch {}
  await AsyncStorage.multiRemove(keys.filter((key) => !key.startsWith('expo-')));
}
