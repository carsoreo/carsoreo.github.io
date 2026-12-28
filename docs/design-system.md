# Design system: carsoreo.github.io

Rewritten 2026-12-23. The idea is the plates in Sanzo Wada's *A Dictionary of Color Combinations*: flat color, large type, square corners, generous margins.

## Color

The four brand colors are Wada's, with hex values from [mattdesl/dictionary-of-colour-combinations](https://github.com/mattdesl/dictionary-of-colour-combinations). Ink and Paper are added for text.

| Name | Hex | Used for |
|---|---|---|
| Antwarp Blue | `#007190` | The pool, and jobs in the career chart (full strength for the one being read, a tint for the rest) |
| Benzol Green | `#00978D` | Data marks only: CSAT squares and certification markers. Too weak for text on Paper (3.4) |
| Cobalt Green ("sage") | `#96D1AA` | The certifications plate, hovers, terminal prompt |
| Pale Lemon Yellow | `#FFEFAE` | The name, the main button on the pool, the contact plate |
| Ink | `#0D2B33` | Text and controls; the page in dark mode, where the K-means plate goes to `#12363F` to stand off it |
| Paper | `#FBF8EF` | The page in light mode |

- Color comes in whole plates, edge to edge. No gradients, glows, tinted cards or shadows.
- Tokens use `light-dark()`, so each has both themes on one line in `style.css`. `[data-theme]` on `<html>` sets `color-scheme` and wins over the system.
- Every text pair is at least 4.5:1 (3:1 for the name). `test/site.test.mjs` checks them.

## Type

| Use | Face | Size |
|---|---|---|
| Name | Bricolage Grotesque 700 | 14.9vw, capped by width and height; two lines on phones |
| Section heading | Bricolage Grotesque 700 | 40 to 84px |
| Role and project titles | Bricolage Grotesque 600 | 27 to 42px |
| List titles | Bricolage Grotesque 600 | 23 to 30px |
| Text | Hanken Grotesk 400 | 17px on 1.6 |
| Terminal and grid labels | System monospace | 14px and 12px |

No small label above a heading. Monospace is only for the prompt and for measurements.

## Layout

- 1280px of content (1408 with its margins), 12 columns, margins of 20 to 64px. The "Show the layout grid" button draws it.
- Text and lists sit in the right 7 columns, with the heading or chart in the left 5.
- Lists are ruled rows, not cards. Square corners everywhere.
- Breakpoints: one column at 1020px, phones at 720px, small phones at 480px. Every control is at least 44px tall.

## Motion

Everything keys off `data-motion` on `<html>`: "on" or "off", from the switch in the nav, or the system's reduced-motion setting until it is used. The photography site shares the saved choice. With it off the pool is a still picture, numbers and charts show their finished state, and only fades and color changes remain.

| What | How |
|---|---|
| The pool | Always moving. Two drops land on load; the pointer leaves a wake; a terminal command lands a drop. Stops when off screen |
| Section headings | Go from condensed to full width as they scroll in, on the typeface's own width axis |
| Career chart | The bar for the role being read lights up |
| CSAT squares | Fill once, in order |
| K-means | One round every 420ms until the centers stop |
| Eagle and Durham photo | Move with the scroll, inside their own space |
| Theme change | The new theme opens as a circle from the button |

No fade-up on scroll, and nothing takes over scrolling.

## Words

First person, plain and factual. No slogans, and only claims that can be backed up. No em dashes.
