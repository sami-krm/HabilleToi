/** Ce que reçoit le widget (tout doit passer par ici : il ne peut rien lire d'autre). */
export interface DailyOutfitWidgetProps {
  city: string;
  temperature: string;      // « 11°/4° »
  weatherSymbol: string;    // SF Symbol de la météo
  outfits: string[][];      // photos de chaque tenue (fichiers partagés avec le widget)
  index: number;            // tenue affichée ; le bouton passe à la suivante
}

/** Ce que l'app envoie : les vêtements des tenues, dont les photos sont copiées pour le widget. */
export interface DailyOutfitWidgetInput {
  city: string;
  temperature: string;
  weatherSymbol: string;
  outfits: { id: string; uri: string }[][];
}
