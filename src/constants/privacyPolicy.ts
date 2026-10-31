// Politique de confidentialité affichée dans Profil > Aide. À garder à jour quand l'app collecte ou envoie de nouvelles données.
export const PRIVACY_UPDATED_AT = '31 octobre 2026';
export const PRIVACY_CONTACT = 'samikrim34@gmail.com';

export const PRIVACY_SECTIONS: { title: string; body: string }[] = [
  {
    title: 'Qui sommes-nous ?',
    body: `HabilleToi est une application éditée par Sami Krim. Pour toute question sur tes données, écris à ${PRIVACY_CONTACT}.`,
  },
  {
    title: 'Les données que nous collectons',
    body: [
      '• Ton compte : ton adresse e-mail et ton mot de passe. Le mot de passe est stocké sous forme chiffrée : personne ne peut le lire, pas même nous.',
      '• Ton profil : ton prénom, ta photo de profil, ton style, ta sensibilité au froid et tes réponses au questionnaire (genre, tranche d’âge, pays, situation, façons d’acheter, boutiques préférées, objectifs).',
      '• Ton dressing : les photos de tes vêtements et ce qui les décrit (type, couleurs, style, prix si tu l’indiques, propre ou sale), tes tenues favorites, ton historique, tes voyages et tes réglages.',
      '• Ta position : seulement si tu l’autorises, pour connaître la météo là où tu es. La ville choisie est enregistrée avec tes réglages.',
      '• Ton calendrier : seulement si tu l’autorises, les titres de tes événements du jour sont lus sur ton téléphone pour deviner l’occasion (sport, soirée…). Ils ne sont jamais envoyés ni enregistrés.',
      'Sans compte, rien n’est enregistré en ligne : tes données restent sur ton téléphone.',
    ].join('\n'),
  },
  {
    title: 'Pourquoi nous les utilisons',
    body: 'Uniquement pour faire fonctionner l’app : te proposer des tenues adaptées à la météo et à ton dressing, reconnaître tes vêtements en photo, préparer ta valise et retrouver tes données quand tu te connectes sur un autre téléphone. Il n’y a ni publicité, ni revente de données, ni pistage.',
  },
  {
    title: 'Avec qui elles sont partagées',
    body: [
      'Nous utilisons quelques services pour faire tourner l’app. Ils ne reçoivent que ce dont ils ont besoin :',
      '• Supabase héberge ton compte, tes données et tes photos.',
      '• Google (Gemini) reçoit les photos de vêtements et de tenues à analyser, pour reconnaître les pièces, et la liste de ton dressing quand tu poses une question au styliste. Avec l’offre gratuite utilisée par l’app, Google peut se servir de ces photos pour améliorer ses services.',
      '• remove.bg reçoit une photo de vêtement quand il faut en retirer le fond et que ton iPhone ne peut pas le faire lui-même.',
      '• Open-Meteo reçoit ta position ou le nom de ta ville pour donner la météo.',
      '• Cloudflare héberge un service de secours pour la reconnaissance des vêtements.',
      'Quand tu ouvres le site d’une boutique depuis l’app, c’est la politique de confidentialité de cette boutique qui s’applique.',
      'Certains de ces services sont situés hors de l’Union européenne ; ces transferts sont encadrés par les garanties prévues par le RGPD.',
    ].join('\n'),
  },
  {
    title: 'Combien de temps elles sont gardées',
    body: 'Tes données en ligne sont gardées tant que ton compte existe. « Supprimer mon compte » (Profil, en bas) efface immédiatement ton compte, tes données et tes photos en ligne, ainsi que tout ce qui est sur ton téléphone.',
  },
  {
    title: 'Tes droits',
    body: `Tu peux à tout moment consulter, corriger, récupérer ou supprimer tes données, et t’opposer à leur utilisation. La plupart se font directement dans l’app ; pour le reste, écris à ${PRIVACY_CONTACT}. Si tu penses que tes droits ne sont pas respectés, tu peux contacter la CNIL (cnil.fr).`,
  },
  {
    title: 'Sécurité',
    body: 'Toutes les données circulent de manière chiffrée. En ligne, chaque compte ne peut accéder qu’à ses propres données et photos.',
  },
  {
    title: 'Moins de 15 ans',
    body: 'Si tu as moins de 15 ans, demande l’accord d’un parent avant de créer un compte.',
  },
  {
    title: 'Modifications',
    body: 'Si cette politique change, la nouvelle version sera affichée ici avec sa date de mise à jour.',
  },
];
