# Logo HabilleToi — « Nuage accroché »

Un nuage suspendu à un crochet de cintre : on accroche la météo, elle devient le vêtement.
Le crochet orange reprend le soleil de l'ancien logo.

## Fichiers

| Fichier | Usage |
|---|---|
| `habilletoi-symbol.svg` | Symbole sur fond sombre ou violet (nuage blanc, crochet orange) |
| `habilletoi-symbol-light.svg` | Symbole sur fond clair (nuage violet, crochet orange foncé) |
| `habilletoi-symbol-black.svg` | Une couleur : gravure, tampon, broderie |
| `habilletoi-symbol-small.svg` (+ `-black`) | Version simplifiée pour 48 px et moins (favicon, notifications) |
| `habilletoi-horizontal.svg` / `-light` | Symbole + nom, en ligne |
| `habilletoi-stacked.svg` / `-light` | Symbole au-dessus du nom |
| `habilletoi-wordmark.svg` / `-light` | Nom seul |
| `habilletoi-icon.svg` | Icône d'app 1024 px (source de `assets/images/icon.png`) |
| `android-*.svg`, `splash-icon.svg`, `splash-screen.svg`, `favicon.svg` | Sources des PNG de `assets/images` |
| `presentation.html` | Planche de présentation avec mises en situation |

Le logotype est dessiné en traits arrondis (pas de police) : aucune licence de fonte n'est nécessaire.
Ses traits restent des `stroke` SVG ; pour une découpe vinyle ou une broderie, les vectoriser dans Figma ou Illustrator.

## Couleurs

| Nom | HEX | Rôle |
|---|---|---|
| Blanc | `#FFFFFF` | Nuage sur fond sombre |
| Soleil | `#FFB347` | Crochet sur fond sombre |
| Violet profond | `#5B34D6` | Nuage sur fond clair |
| Soleil foncé | `#F08A24` | Crochet sur fond clair |
| Nuit | `#0E0A24` | Nom sur fond clair, fond de l'app |
| Dégradé icône | `#A47BFF → #6C3BF0 → #2A1366` | Fond de l'icône d'app |

## Règles

- **Marge de protection** : autour du logo, garder au moins la largeur de la boucle du crochet.
- **Tailles minimales** : symbole 24 px (en dessous, utiliser `-small`) ; logo horizontal 120 px de large.
- **Fonds** : blanc, nuit, violet de l'app. Sur photo, seulement sur une zone calme et sombre.
- **À éviter** : déformer, tourner, changer les couleurs du crochet et du nuage, ajouter une ombre ou un contour,
  retirer le crochet, recomposer le nom dans une autre police.

## Régénérer les PNG de l'app

Rendu avec `render_png.py` du skill `logo-design` (headless Chrome), par exemple :

```bash
python3 render_png.py assets/branding/habilletoi-icon.svg -o assets/images/icon.png --size 1024
```

Mêmes commandes pour `android-foreground` (512), `android-background` (512), `android-monochrome` (432),
`splash-icon` (512), `favicon` (48), `habilletoi-symbol` → `logo-mark.png` (384), `habilletoi-horizontal` → `logo-horizontal.png`
(660, écran de bienvenue) et `splash-screen` (1179 × 2556, écran de lancement et de chargement).
