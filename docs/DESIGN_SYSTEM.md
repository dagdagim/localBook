# LocalBook — Editorial Design System

## Design Philosophy
LocalBook adopts an editorial hospitality & lifestyle aesthetic inspired by *Monocle*, *Design Hotels*, and *Resy*: generous negative space, crisp typographic contrast, real-world photography, tactile surfaces, and disciplined interactive density.

## Color Tokens
| Token | Hex | Usage |
|---|---|---|
| `--bg-canvas` | `#FAF8F5` | Primary warm alabaster page background |
| `--bg-surface` | `#F3EFE9` | Secondary stone-tinted sections, subtle wells |
| `--bg-elevated` | `#FFFFFF` | Cards, modals, dropdowns, dashboard panels |
| `--ink-primary` | `#181715` | Deep charcoal headings, primary body, icons |
| `--ink-secondary` | `#4A4640` | Secondary body copy, table values |
| `--ink-muted` | `#78726A` | Metadata, captions, timestamps, placeholders |
| `--border-hairline` | `#E6E0D6` | Refined 1px card, input, and divider borders |
| `--accent-primary` | `#B84A2F` | Sienna Terracotta CTAs, active indicators, key links |
| `--accent-hover` | `#9E3C24` | Hover/pressed state for primary actions |
| `--accent-soft` | `#FBF1EE` | Subtle terracotta tint for active pills/badges |
| `--status-success` | `#2A5C48` | Confirmed bookings, verified badges, open status |
| `--status-warning` | `#A66D1B` | Pending reviews/bookings, star ratings (`#C47F17`) |
| `--status-danger` | `#A83232` | Cancelled status, destructive actions, field errors |

## Typography
- **Editorial Display**: `'Newsreader', Georgia, serif` — used for hero headlines, section lead titles, and editorial callouts (`letter-spacing: -0.02em`).
- **UI & Body Sans**: `'Plus Jakarta Sans', 'Noto Sans Ethiopic', system-ui, sans-serif` — clean geometric sans with Ethiopic script pairing for seamless English & Amharic rendering.
- **Numeric Precision**: `font-variant-numeric: tabular-nums` on prices, ratings, analytics KPIs, and time slots.

## Layout & Component Rules
- **No uniform grid monotony**: Homepage mixes asymmetric editorial spotlight (1+2 split), horizontal category index strip, staggered destination gallery, split promotional feature, and compact experience list rows.
- **Iconography**: Exclusive use of `lucide-react` at `1.75px` stroke weight. Zero emojis in interface chrome.
- **Radius & Elevation**: Refined `8px–12px` card radius, `6px–8px` control radius, hairline `#E6E0D6` borders over heavy drop shadows.
- **Feedback States**: Purpose-built skeleton loaders, actionable empty states, inline field errors, and non-blocking toast notifications.
