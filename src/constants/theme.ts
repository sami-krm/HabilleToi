import { Appearance, type ColorValue, DynamicColorIOS, Platform, type TextStyle } from 'react-native';

/**
 * Couleur qui suit le mode clair ou sombre du téléphone.
 * shortcut: sur Android et le web, le mode est lu au lancement ; pour suivre un changement en direct, passer par un contexte.
 */
const startsDark = Appearance.getColorScheme() === 'dark';
const duo = (light: string, dark: string): ColorValue =>
  Platform.OS === 'ios' ? DynamicColorIOS({ light, dark }) : startsDark ? dark : light;

// Couleurs du logo « h du matin » (assets/branding/README.md). L'interface reste neutre pour que la couleur des
// vêtements se voie telle qu'elle est ; l'orange est réservé à « maintenant » et à ce que l'on porte, le violet aux actions.
export const Palette = {
  background: duo('#FFFFFF', '#0E0A24'),
  surface: duo('#F4F4F7', '#1B1636'),           // cartes et groupes
  surfaceRaised: duo('#E9E9EF', '#2A2349'),     // champs, puces, boutons posés sur une carte
  surfaceSelected: duo('#DCDBE6', '#3A3160'),
  border: duo('rgba(14,10,36,0.08)', 'rgba(255,255,255,0.10)'),
  hairline: duo('rgba(14,10,36,0.18)', 'rgba(255,255,255,0.24)'), // tringle, contour des pastilles de couleur
  text: duo('#0E0A24', '#FFFFFF'),
  textSecondary: duo('#5F5B75', '#B4AED0'),
  accent: duo('#5B34D6', '#AB98FF'),            // textes et icônes que l'on peut toucher
  accentFill: duo('#5B34D6', '#6C3BF0'),        // fond des boutons d'action
  onAccent: '#FFFFFF',
  accentSoft: duo('#ECE7FC', '#2B2160'),
  sun: duo('#F08A24', '#FFB347'),               // crochet, heure actuelle
  sunFill: '#FFB347',                           // « Je la porte »
  onSun: '#0E0A24',
  ink: duo('#0E0A24', '#FFFFFF'),               // pastille choisie
  onInk: duo('#FFFFFF', '#0E0A24'),
  success: duo('#17784C', '#3DDC9B'),
  danger: duo('#C22645', '#FF7D8C'),
  warning: duo('#8A5200', '#FFC15E'),
  warningSoft: duo('#FFF1DC', '#33270F'),
  rain: duo('#2560D8', '#8FC7FF'),
  white: '#FFFFFF',                             // sur un paysage ou un aplat de couleur seulement
  black: '#0E0A24',
  overlay: 'rgba(255,255,255,0.20)',            // boutons translucides posés sur un paysage
  studio: duo('#EDEDF1', '#E3E3E9'),            // fond des photos de vêtements, clair dans les deux modes
} as const;

/** Violet du logo : écran de lancement et bienvenue. */
export const BrandGradient = 'linear-gradient(160deg, #A47BFF 0%, #6C3BF0 55%, #2A1366 100%)';

export const Radius = {
  card: 24,
  tile: 18,
  pill: 999,
} as const;

/** Police arrondie du système, écho des lettres rondes du logo : titres et chiffres. Le reste garde la police normale. */
const rounded = Platform.select({ ios: 'ui-rounded' });

export const Type = {
  title: { fontFamily: rounded, fontSize: 32, lineHeight: 38, fontWeight: '800', letterSpacing: -0.4, color: Palette.text },
  heading: { fontFamily: rounded, fontSize: 24, lineHeight: 30, fontWeight: '800', letterSpacing: -0.2, color: Palette.text },
  section: { fontFamily: rounded, fontSize: 19, lineHeight: 25, fontWeight: '700', color: Palette.text },
  number: { fontFamily: rounded, fontWeight: '700', fontVariant: ['tabular-nums'], color: Palette.text },
} satisfies Record<string, TextStyle>;

/** Place laissée en bas des écrans pour la barre d'onglets flottante. */
export const TabBarSpace = 120;
