# Logo HabilleToi — « h du matin »

Le h de HabilleToi est une arche : le soleil se lève dessous, chaque matin, quand on choisit sa tenue.

## Fichiers

| Fichier | Usage |
|---|---|
| `habilletoi-symbol.svg` | Symbole sur fond sombre ou violet (h blanc, soleil orange) |
| `habilletoi-symbol-light.svg` | Symbole sur fond clair (h violet, soleil orange foncé) |
| `habilletoi-symbol-black.svg` | Une couleur : gravure, tampon, broderie |
| `habilletoi-wordmark.svg` / `-light` | Nom complet, sur fond sombre / clair. Son h est le symbole |
| `habilletoi-icon.svg` | Icône d'app 1024 px |
| `android-*.svg`, `splash-icon.svg`, `splash-screen.svg`, `favicon.svg` | Sources des PNG de `assets/images` |

Le nom est dessiné en traits arrondis (pas de police) : aucune licence de fonte n'est nécessaire.
Ses traits restent des `stroke` SVG ; pour une découpe vinyle ou une broderie, les vectoriser dans Figma ou Illustrator.

## Couleurs

| Nom | HEX | Rôle |
|---|---|---|
| Blanc | `#FFFFFF` | Lettres sur fond sombre |
| Soleil | `#FFB347` | Soleil sur fond sombre |
| Violet profond | `#5B34D6` | Symbole sur fond clair |
| Soleil foncé | `#F08A24` | Soleil sur fond clair |
| Nuit | `#0E0A24` | Nom sur fond clair |
| Dégradé icône | `#A47BFF → #6C3BF0 → #2A1366` | Fond de l'icône d'app |

## Règles

- **Marge de protection** : garder autour du logo au moins la largeur du soleil.
- **Tailles minimales** : symbole 16 px ; nom 120 px de large.
- **À éviter** : coller le symbole devant le nom (on lirait « hhabilleToi »), retirer le soleil, déformer, tourner,
  ajouter une ombre ou un contour.

## Régénérer les PNG de l'app

Rendu avec `render_png.py` du skill `logo-design` (headless Chrome), par exemple :

```bash
python3 render_png.py assets/branding/habilletoi-icon.svg -o assets/images/icon.png --size 1024
```

Mêmes commandes pour `android-foreground` (512), `android-background` (512), `android-monochrome` (432),
`splash-icon` (512), `favicon` (48), `habilletoi-wordmark` → `logo-horizontal.png` (660 × 116, écran de bienvenue)
et `splash-screen` (1179 × 2556, écran de lancement et de chargement).
