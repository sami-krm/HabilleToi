# HabilleToi — film motion design

GOAL: comprendre en 38 s que l'app transforme météo + dressing en une tenue, et retenir le h au soleil levant.
OUTPUT: HyperFrames, 1080 x 1920, 60 i/s, 38 s.
MUSIQUE: « upbeat trendy fashion pop, claps » (catalogue HeyGen, piste 92ec1d8a5dac4f27837fcd593754d9f4).
126 BPM, temps B = 60/126 = 0,47619 s, mesure = 1,90476 s, décalage 0. Claps sur les temps 2 et 4.
Intro mesures 0-3, drop à 7,619 (mesure 4), pied sur chaque temps mesure 17, coup final à 34,286 (mesure 18).

LOOK: interface neutre de l'app (clair #FFFFFF, sombre #0E0A24, fond photo #EDEDF1), aplats violet #6C3BF0 et soleil #FFB347,
les 5 vrais paysages de l'accueil. Titres Nunito 900, 118-150 px. Interface Inter, reprise des styles du code (src/), jamais inventée.
Vêtements en aplat, une ombre et des coutures, reconnaissables sans légende.
MOTION: impact posé pile sur le temps (tl.set), rebond après ; départ des gros mouvements 0,12-0,25 s avant.

| Scène | Mesures | Temps | Mouvement principal |
|---|---|---|---|
| intro | 0-3 | 0 - 7,619 | un vêtement par clap sur le crochet, puis la météo change et tout tombe avec la montée |
| ciel | 4-5 | 7,619 - 11,429 | les 5 paysages en raccord, un par clap, le bon vêtement avec chacun |
| accueil | 6-7 | 11,429 - 15,238 | le paysage se range en haut de l'écran d'accueil, les heures arrivent en doubles croches |
| dressing | 8-11 | 15,238 - 22,857 | les pièces tombent en grille, passage en mode sombre sur la mesure 10, trois pièces sont choisies |
| tenue | 12-13 | 22,857 - 26,667 | tenue gardée, le crochet glisse sur « Soirée », puis « Je la porte », un clap chacun |
| valise | 14-15 | 26,667 - 30,476 | une pièce cochée par temps |
| final | 16-19 | 30,476 - 38 | l'équation, le soleil se lève, le h tombe dessus sur le coup final puis devient la 1re lettre du nom |

BANNED: logo avant la fin, fondus-glissés partout, halos, particules, téléphone incliné en 3D, titres qui dérivent,
promesse absente de l'app (pas de « disponible sur l'App Store »).
