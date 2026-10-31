// Les liens des e-mails ne sont pas des pages : « mot de passe oublié » est lu par l'écran de connexion ou le layout racine,
// la confirmation d'inscription rouvre simplement l'app.
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  if (path.includes('reset-password') || path.includes('compte-confirme')) return initial ? '/' : null;
  return path;
}
