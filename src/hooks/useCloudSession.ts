import { useEffect, useState } from 'react';

import { getCloudSession, onCloudSessionChange, type CloudSession } from '@/services/cloudSync';

/** Compte connecté sur ce téléphone (null sans compte), tenu à jour à la connexion et à la déconnexion. */
export function useCloudSession() {
  const [session, setSession] = useState<CloudSession | null>(null);
  useEffect(() => {
    getCloudSession().then(setSession).catch(() => setSession(null));
    return onCloudSessionChange(setSession);
  }, []);
  return session;
}
