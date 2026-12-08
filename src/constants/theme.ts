// Thème « nuit violette » : ciel dégradé du violet à l'indigo profond, cartes en verre teinté.
export const Palette = {
  background: '#0E0A24',                    // bas du ciel, derrière tout
  surface: '#211A47',                       // cartes et listes (opaque : certaines s'empilent)
  surfaceRaised: '#2D2463',                 // boutons ronds, puces, champs de saisie
  surfaceSelected: '#3B3080',
  border: 'rgba(255,255,255,0.10)',
  hairline: 'rgba(255,255,255,0.22)',       // fin contour des pastilles de couleur sur fond sombre
  text: '#FFFFFF',
  textSecondary: '#ADA6CF',
  accent: '#8E72FF',
  accentSoft: 'rgba(142,114,255,0.22)',
  success: '#34D399',
  danger: '#FF6B7A',
  warning: '#FBBF24',
  white: '#FFFFFF',
  black: '#000000',
  onAccent: '#FFFFFF',                      // texte et icônes sur fond violet ou sur « ink »
  ink: '#3B3080',                           // pastille sélectionnée des sélecteurs
  shadow: '#000000',
  overlay: 'rgba(255,255,255,0.14)',        // boutons translucides posés sur le dégradé
  studio: '#F2F2F4',                        // fond clair des photos de vêtements, comme une fiche produit
} as const;

/** Ciel de l'accueil : violet lumineux en haut qui descend vers la nuit. */
export const HeaderGradient = 'linear-gradient(180deg, #5534C9 0%, #2E1B7E 32%, #18104C 64%, #0E0A24 100%)';
/** Ciel plus sombre des autres écrans. */
export const SoftGradient = 'linear-gradient(180deg, #2E1B7E 0%, #18104C 45%, #0E0A24 100%)';

/** Carte en verre : voile blanc translucide et fin liseré clair, posé sur le ciel. */
export const Glass = {
  backgroundColor: 'rgba(255,255,255,0.07)',
  borderWidth: 1,
  borderColor: 'rgba(255,255,255,0.12)',
} as const;

export const Radius = {
  card: 28,
  pill: 999,
} as const;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const MaxContentWidth = 800;
