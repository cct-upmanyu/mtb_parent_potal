# MyTravelBox design foundations

Design tokens live in `tokens.css` and use a light warm-paper canvas with raised white surfaces, ink neutrals, a single orange action color, and restrained gold accents. Inter and Plus Jakarta Sans are bundled locally through Fontsource. Use 8px spacing increments, 8/12/20/28px radii, and the `--shadow-sm/md/lg` elevation tokens. Respect `prefers-reduced-motion`.

## Text contrast pairs

Contrast ratios below use WCAG relative luminance, rounded to two decimals. For normal text, target 4.5:1 or higher. Orange (`#F26B1D`) is an accent fill and is not used with white text; orange buttons use dark ink text or the pressed orange (`#C24C0A`) with white text.

| Foreground | Background | Ratio | Use |
| --- | --- | ---: | --- |
| `#0B1620` | `#FFFFFF` | 17.83:1 | Main text on cards |
| `#42566A` | `#FFFFFF` | 7.04:1 | Body text on cards |
| `#42566A` | `#F7F5F2` | 6.49:1 | Body text on page |
| `#5D6E7F` | `#FFFFFF` | 5.25:1 | Secondary labels on cards |
| `#B84307` | `#FFFFFF` | 5.46:1 | Orange links on white |
| `#FFFFFF` | `#C24C0A` | 4.85:1 | Primary action buttons |
| `#14804A` | `#E6F5EC` | 4.72:1 | Success badge text |
| `#934307` | `#FEF3C7` | 5.91:1 | Warning badge text |
| `#C0362C` | `#FDECEA` | 4.79:1 | Danger badge text |
| `#245DB3` | `#E8F0FD` | 5.13:1 | Information badge text |

Treat icons, large display text, and decorative colors as accents; pair every status color with a visible text label. Keep focus rings visible and ensure controls have at least a 44px touch target on mobile.
