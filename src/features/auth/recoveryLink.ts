import { RESET_REDIRECT } from '@/services/cloudSync';

export type RecoveryLink =
  | { access_token: string; refresh_token: string; expires_in: number }
  | { error: string };

/** Lit le lien renvoyé par Supabase : meteovetements://reset-password#access_token=…&refresh_token=…&type=recovery */
export function parseRecoveryLink(url: string | null): RecoveryLink | null {
  if (!url?.startsWith(RESET_REDIRECT)) return null;
  const params: Record<string, string> = {};
  for (const pair of (url.split('#')[1] ?? url.split('?')[1] ?? '').split('&')) {
    const [key, value = ''] = pair.split('=');
    if (key) params[key] = decodeURIComponent(value.replace(/\+/g, ' '));
  }
  if (params.access_token && params.refresh_token) {
    return { access_token: params.access_token, refresh_token: params.refresh_token, expires_in: Number(params.expires_in) || 3600 };
  }
  return { error: 'Ce lien a expiré ou a déjà servi. Demande un nouveau lien.' };
}

// Un lien ne sert qu'une fois, et l'écran « Mot de passe oublié » ouvert le traite lui-même :
// sur iOS, la fenêtre du layout racine ne peut pas s'afficher par-dessus une autre fenêtre.
export const recoveryState = { screenWaiting: false, used: new Set<string>() };
