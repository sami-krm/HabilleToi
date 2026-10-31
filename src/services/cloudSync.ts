import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { File, Paths } from 'expo-file-system';

import { clearUserData, restoreBackupString } from '@/services/backupService';
import { currentDocumentUri } from '@/storage/localFiles';
import type { ClothingItem } from '@/types';

const PROJECT_URL = process.env.EXPO_PUBLIC_SUPABASE_URL?.replace(/\/$/, '');
const ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const SESSION_KEY = 'supabase-session';
const BUCKET = 'wardrobe-backups';

export interface CloudSession {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  user: { id: string; email?: string };
}

interface AuthResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  user?: { id?: string; email?: string };
  msg?: string;
  message?: string;
  error_description?: string;
  error?: string;
}

export const isCloudSyncConfigured = () => Boolean(PROJECT_URL && ANON_KEY);

function requireConfig() {
  if (!PROJECT_URL || !ANON_KEY) throw new Error('La synchronisation en ligne n’est pas configurée pour cette version.');
  return { projectUrl: PROJECT_URL, anonKey: ANON_KEY };
}

async function errorMessage(response: Response) {
  try {
    const payload = await response.json() as AuthResponse;
    return payload.msg ?? payload.message ?? payload.error_description ?? payload.error ?? `Erreur serveur (${response.status}).`;
  } catch {
    return `Erreur serveur (${response.status}).`;
  }
}

function makeSession(response: AuthResponse): CloudSession {
  if (!response.access_token || !response.refresh_token || !response.user?.id) {
    throw new Error('Compte créé. Vérifie ton adresse e-mail, puis connecte-toi.');
  }
  return {
    access_token: response.access_token,
    refresh_token: response.refresh_token,
    expires_at: Date.now() + (response.expires_in ?? 3600) * 1000,
    user: { id: response.user.id, email: response.user.email },
  };
}

const sessionListeners = new Set<(session: CloudSession | null) => void>();

/** Prévient quand on se connecte ou se déconnecte. Renvoie de quoi arrêter l'écoute. */
export function onCloudSessionChange(listener: (session: CloudSession | null) => void) {
  sessionListeners.add(listener);
  return () => { sessionListeners.delete(listener); };
}

async function saveSession(session: CloudSession) {
  await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session));
  sessionListeners.forEach((listener) => listener(session));
}

async function forgetSession() {
  await SecureStore.deleteItemAsync(SESSION_KEY);
  sessionListeners.forEach((listener) => listener(null));
}

async function readSavedSession(): Promise<CloudSession | null> {
  const raw = await SecureStore.getItemAsync(SESSION_KEY);
  if (!raw) return null;
  try { return JSON.parse(raw) as CloudSession; } catch { return null; }
}

async function authRequest(path: string, body: Record<string, string>) {
  const { projectUrl, anonKey } = requireConfig();
  const response = await fetch(`${projectUrl}/auth/v1/${path}`, {
    method: 'POST',
    headers: { apikey: anonKey, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(await errorMessage(response));
  return response.json() as Promise<AuthResponse>;
}

export async function createCloudAccount(email: string, password: string) {
  const response = await authRequest(`signup?redirect_to=${encodeURIComponent(CONFIRM_REDIRECT)}`, { email: email.trim(), password });
  if (!response.access_token) return null;
  const session = makeSession(response);
  await saveSession(session);
  return session;
}

export async function signInCloudAccount(email: string, password: string) {
  const response = await authRequest('token?grant_type=password', { email: email.trim(), password });
  const session = makeSession(response);
  await saveSession(session);
  return session;
}

/** Adresse où Supabase renvoie après le lien « mot de passe oublié » (à autoriser dans Authentication > URL Configuration). */
export const RESET_REDIRECT = 'meteovetements://reset-password';
/** Adresse où renvoie le lien de confirmation d'inscription : rouvre l'app (même réglage dans Supabase). */
export const CONFIRM_REDIRECT = 'meteovetements://compte-confirme';

/** Envoie par e-mail un lien qui rouvre l'app pour choisir un nouveau mot de passe. */
export async function requestPasswordReset(email: string) {
  await authRequest(`recover?redirect_to=${encodeURIComponent(RESET_REDIRECT)}`, { email: email.trim() });
}

/** Enregistre le nouveau mot de passe avec les jetons du lien reçu par e-mail, et connecte l'utilisateur. */
export async function setPasswordFromRecovery(tokens: { access_token: string; refresh_token: string; expires_in: number }, newPassword: string) {
  const { projectUrl, anonKey } = requireConfig();
  const response = await fetch(`${projectUrl}/auth/v1/user`, {
    method: 'PUT',
    headers: { apikey: anonKey, Authorization: `Bearer ${tokens.access_token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ password: newPassword }),
  });
  if (!response.ok) throw new Error(await errorMessage(response));
  const session = makeSession({ ...tokens, user: await response.json() as AuthResponse['user'] });
  await saveSession(session);
  return session;
}

export async function getCloudSession(): Promise<CloudSession | null> {
  const saved = await readSavedSession();
  if (!saved) return null;
  if (saved.expires_at > Date.now() + 60_000) return saved;
  try {
    const response = await authRequest('token?grant_type=refresh_token', { refresh_token: saved.refresh_token });
    const refreshed = makeSession(response);
    await saveSession(refreshed);
    return refreshed;
  } catch {
    await forgetSession();
    return null;
  }
}

export async function getCloudAccessToken(): Promise<string> {
  const session = await getCloudSession();
  if (!session) throw new Error('Connecte-toi à ton compte (Profil) pour utiliser cette fonction.');
  return session.access_token;
}

export async function signOutCloudAccount() {
  await saveCloudBackup().catch(() => {});
  await AsyncStorage.removeItem(SYNC_KEY);
  const session = await getCloudSession();
  if (session && PROJECT_URL && ANON_KEY) {
    await fetch(`${PROJECT_URL}/auth/v1/logout`, {
      method: 'POST',
      headers: { apikey: ANON_KEY, Authorization: `Bearer ${session.access_token}` },
    }).catch(() => {});
  }
  await forgetSession();
}

const storageUrl = (path: string) => `${requireConfig().projectUrl}/storage/v1/object/${BUCKET}/${path}`;
const photoPath = (userId: string, id: string) => `${userId}/photos/${id.replace(/[^a-zA-Z0-9_-]/g, '')}.jpg`;

function authHeaders(session: CloudSession) {
  return { apikey: requireConfig().anonKey, Authorization: `Bearer ${session.access_token}` };
}

async function dbRequest(session: CloudSession, method: 'GET' | 'POST' | 'DELETE', query: string, body?: unknown) {
  const response = await fetch(`${requireConfig().projectUrl}/rest/v1/${query}`, {
    method,
    headers: {
      ...authHeaders(session),
      ...(method === 'POST' ? { 'content-type': 'application/json', Prefer: 'resolution=merge-duplicates' } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (!response.ok) throw new Error(await errorMessage(response));
  return response;
}

// Dernier état échangé avec la base : seules les clés modifiées depuis sont renvoyées ou récupérées.
// values : valeur sur ce téléphone ; remote : valeur telle qu'elle est dans la base (photos d'un autre téléphone comprises).
const SYNC_KEY = '@sync/state';
interface SyncState { userId: string; values: Record<string, string>; remote: Record<string, string>; photos: Record<string, string> }

async function loadSyncState(userId: string): Promise<SyncState> {
  try {
    const state = JSON.parse(await AsyncStorage.getItem(SYNC_KEY) ?? 'null') as SyncState | null;
    if (state?.userId === userId) return { ...state, remote: state.remote ?? {} };
  } catch {}
  return { userId, values: {}, remote: {}, photos: {} };
}

async function readLocalData() {
  const keys = (await AsyncStorage.getAllKeys()).filter((key) => key !== SYNC_KEY && !key.startsWith('expo-'));
  const local: Record<string, string> = {};
  for (const [key, value] of await AsyncStorage.multiGet(keys)) if (value !== null) local[key] = value;
  return local;
}

/** Photos locales référencées par une donnée : vêtements du dressing et photo de profil. */
function photoRefs(key: string, value: string): [string, string][] {
  try {
    if (key === '@wardrobe/items') return (JSON.parse(value) as ClothingItem[]).filter((item) => item.uri?.startsWith('file://')).map((item) => [item.id, currentDocumentUri(item.uri)]);
    if (key === 'profile') {
      const avatar = (JSON.parse(value) as { avatar?: string }).avatar;
      return avatar?.startsWith('file://') ? [['profile-avatar', currentDocumentUri(avatar)]] : [];
    }
  } catch {}
  return [];
}

function withLocalPhotos(key: string, value: string, uris: Map<string, string>) {
  if (key === '@wardrobe/items') {
    return JSON.stringify((JSON.parse(value) as ClothingItem[]).map((item) => ({ ...item, uri: uris.get(item.id) ?? item.uri })));
  }
  if (key === 'profile' && uris.has('profile-avatar')) return JSON.stringify({ ...JSON.parse(value), avatar: uris.get('profile-avatar') });
  return value;
}

async function pushChanges() {
  const session = await getCloudSession();
  if (!session) return;
  const state = await loadSyncState(session.user.id);
  const local = await readLocalData();
  const changed = Object.entries(local).filter(([key, value]) => state.values[key] !== value);
  const removed = Object.keys(state.values).filter((key) => !(key in local));

  // Une photo refusée ne bloque pas le reste : elle sera renvoyée au prochain passage
  let photosChanged = false;
  for (const [key, value] of Object.entries(local)) {
    for (const [id, uri] of photoRefs(key, value)) {
      if (state.photos[id] === uri) continue;
      try {
        const file = new File(uri);
        if (!file.exists) continue;
        const result = await file.upload(storageUrl(photoPath(session.user.id, id)), {
          httpMethod: 'POST', mimeType: 'image/jpeg', headers: { ...authHeaders(session), 'x-upsert': 'true' },
        });
        if (result.status >= 300) throw new Error(`statut ${result.status} ${result.body}`);
        state.photos[id] = uri;
        photosChanged = true;
      } catch (e) {
        console.warn('Envoi d’une photo impossible :', e);
      }
    }
  }
  if (changed.length) {
    const updatedAt = new Date().toISOString();
    await dbRequest(session, 'POST', 'user_data', changed.map(([key, value]) => ({ user_id: session.user.id, key, value, updated_at: updatedAt })));
  }
  if (removed.length) {
    await dbRequest(session, 'DELETE', `user_data?key=in.(${encodeURIComponent(removed.map((key) => `"${key}"`).join(','))})`);
  }
  if (!changed.length && !removed.length && !photosChanged) return;
  for (const [key, value] of changed) { state.values[key] = value; state.remote[key] = value; }
  for (const key of removed) { delete state.values[key]; delete state.remote[key]; }
  await AsyncStorage.setItem(SYNC_KEY, JSON.stringify(state));
}

/**
 * Écrit sur le téléphone les lignes de la base qui ont changé depuis le dernier échange, photos comprises.
 * Sans `force`, ce qui a été modifié ici et pas encore envoyé est gardé : l'envoi qui suit l'emporte.
 * Renvoie le nombre de données changées sur le téléphone.
 */
async function applyRows(session: CloudSession, rows: { key: string; value: string }[], state: SyncState, force: boolean) {
  const local = await readLocalData();
  const unsentHere = (key: string) => !force && local[key] !== state.values[key];
  const values: [string, string][] = [];
  for (const { key, value } of rows) {
    if (unsentHere(key) || (!force && state.remote[key] === value)) continue;
    if (!force && local[key] === value) { state.remote[key] = value; continue; }
    const uris = new Map<string, string>();
    for (const [id] of photoRefs(key, value)) {
      try {
        const file = await File.downloadFileAsync(storageUrl(photoPath(session.user.id, id)),
          new File(Paths.document, `synced-${id.replace(/[^a-zA-Z0-9_-]/g, '')}.jpg`), { headers: authHeaders(session), idempotent: true });
        uris.set(id, file.uri);
        state.photos[id] = file.uri;
      } catch {}
    }
    const localValue = withLocalPhotos(key, value, uris);
    values.push([key, localValue]);
    state.values[key] = localValue;
    state.remote[key] = value;
  }
  // Supprimé de la base par un autre téléphone, et pas retouché ici depuis
  const inBase = new Set(rows.map((row) => row.key));
  const removed = force ? [] : Object.keys(state.remote).filter((key) => !inBase.has(key) && !unsentHere(key));
  if (values.length) await AsyncStorage.multiSet(values);
  if (removed.length) await AsyncStorage.multiRemove(removed);
  for (const key of removed) { delete state.values[key]; delete state.remote[key]; }
  await AsyncStorage.setItem(SYNC_KEY, JSON.stringify(state));
  return values.length + removed.length;
}

async function fetchRows(session: CloudSession) {
  return await (await dbRequest(session, 'GET', 'user_data?select=key,value')).json() as { key: string; value: string }[];
}

let pushing: Promise<unknown> | null = null;

/** Enregistre dans la base ce qui a changé sur le téléphone (sans compte connecté : ne fait rien). */
export function saveCloudBackup() {
  pushing ??= pushChanges().finally(() => { pushing = null; });
  return pushing as Promise<void>;
}

/**
 * À l'ouverture de l'app : récupère ce qu'un autre téléphone a changé, puis envoie ce qui a changé ici.
 * Sans compte connecté : ne fait rien. Renvoie le nombre de données changées sur ce téléphone.
 */
export async function pullCloudChanges() {
  // Un seul échange à la fois : les envois demandés pendant ce temps attendent celui-ci
  await pushing?.catch(() => {});
  const run = (async () => {
    const session = await getCloudSession();
    if (!session) return 0;
    const count = await applyRows(session, await fetchRows(session), await loadSyncState(session.user.id), false);
    await pushChanges();
    return count;
  })();
  pushing = run.finally(() => { pushing = null; });
  return run;
}

/** Récupère les données du compte sur ce téléphone, puis envoie ce qui n'existait qu'ici. Renvoie le nombre de données récupérées. */
export async function restoreCloudBackup() {
  const session = await getCloudSession();
  if (!session) throw new Error('Connecte-toi à ton compte pour récupérer tes données.');
  const rows = await fetchRows(session);

  if (!rows.length) {
    // Compte de l'ancien système : un seul fichier de sauvegarde
    const old = await fetch(storageUrl(`${session.user.id}/backup.json`), { headers: authHeaders(session) });
    const count = old.ok ? await restoreBackupString(await old.text()) : 0;
    await saveCloudBackup();
    return count;
  }

  await applyRows(session, rows, await loadSyncState(session.user.id), true);
  await saveCloudBackup();
  return rows.length;
}

/** Supprime définitivement le compte (données et photos en ligne), puis tout ce qui est sur ce téléphone. */
export async function deleteCloudAccount() {
  const session = await getCloudSession();
  if (!session) throw new Error('Connecte-toi à ton compte pour le supprimer.');
  const response = await fetch(`${requireConfig().projectUrl}/functions/v1/delete-account`, { method: 'POST', headers: authHeaders(session) });
  if (!response.ok) throw new Error(await errorMessage(response));
  // La session d'abord : plus aucun envoi automatique vers un compte qui n'existe plus
  await forgetSession();
  await clearUserData();
}
