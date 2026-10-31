import { File, Paths } from 'expo-file-system';

/**
 * iOS peut déplacer le dossier de l'app (mise à jour, réinstallation) : une photo enregistrée avec son
 * ancien chemin complet est recollée au dossier Documents actuel. Les autres adresses restent telles quelles.
 */
export function currentDocumentUri(uri: string) {
  const marker = '/Documents/';
  const at = uri.indexOf(marker);
  if (!uri.startsWith('file://') || at < 0) return uri;
  return new File(Paths.document, uri.slice(at + marker.length)).uri;
}
