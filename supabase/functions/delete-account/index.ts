// @ts-nocheck
// Supprime le compte de l'appelant : ses photos du bucket, puis l'utilisateur (ses lignes user_data partent en cascade).
import { cors, json } from '../_shared/gemini.ts';

const BUCKET = 'wardrobe-backups';

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (request.method !== 'POST') return json({ error: 'Méthode non prise en charge.' }, 405);

  const projectUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const authorization = request.headers.get('Authorization');
  if (!projectUrl || !anonKey || !serviceKey) return json({ error: 'La suppression de compte n’est pas configurée sur le serveur.' }, 503);
  if (!authorization?.startsWith('Bearer ')) return json({ error: 'Connecte-toi à ton compte.' }, 401);

  const userResponse = await fetch(`${projectUrl}/auth/v1/user`, { headers: { apikey: anonKey, Authorization: authorization } });
  if (!userResponse.ok) return json({ error: 'Ta session a expiré. Reconnecte-toi.' }, 401);
  const { id } = await userResponse.json();
  const admin = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'content-type': 'application/json' };

  // Les fichiers d’abord : un utilisateur qui possède encore des fichiers ne peut pas être supprimé
  // shortcut: 1000 photos au plus par liste, à paginer si un dressing dépasse cette taille
  for (const prefix of [`${id}/photos`, id]) {
    const list = await fetch(`${projectUrl}/storage/v1/object/list/${BUCKET}`, {
      method: 'POST', headers: admin, body: JSON.stringify({ prefix, limit: 1000 }),
    });
    if (!list.ok) return json({ error: 'Impossible de lister tes photos.' }, 500);
    const files = (await list.json()).filter((f) => f.id).map((f) => `${prefix}/${f.name}`);
    if (!files.length) continue;
    const removed = await fetch(`${projectUrl}/storage/v1/object/${BUCKET}`, {
      method: 'DELETE', headers: admin, body: JSON.stringify({ prefixes: files }),
    });
    if (!removed.ok) return json({ error: 'Impossible de supprimer tes photos.' }, 500);
  }

  const deleted = await fetch(`${projectUrl}/auth/v1/admin/users/${id}`, { method: 'DELETE', headers: admin });
  if (!deleted.ok) return json({ error: 'Impossible de supprimer le compte.' }, 500);
  return json({ ok: true });
});
