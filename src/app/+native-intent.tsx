// Le lien « mot de passe oublié » n'est pas une page : il est lu par l'écran de connexion ou le layout racine.
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  if (path.includes('reset-password')) return initial ? '/' : null;
  return path;
}
