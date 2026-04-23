# IB IA Deadline Planner

A single-page static utility that helps IB Diploma students reverse-engineer a week-by-week schedule across all six Internal Assessments. Features a bottleneck heatmap (three or more phases colliding in a single week are flagged in amber), `.ics` + CSV exports, and full light/dark modes. All data stays in the browser (`localStorage`). WCAG 2.2 Level AA compliant.

## Stack

- Vanilla HTML + CSS + JavaScript. No build step.
- Fraunces (display serif) + Inter (body sans) via Google Fonts.
- `localStorage` for persistence.
- Target: any static host — configured for Cloudflare Pages.

## Local preview

```bash
# any static server works — here's one with no install:
npx serve . -l 3000
# or Python:
python3 -m http.server 3000
```

Then open <http://localhost:3000>.

## File map

| File             | Purpose                                                              |
| ---------------- | -------------------------------------------------------------------- |
| `index.html`     | Page shell, semantic landmarks, form + output regions                |
| `styles.css`     | Design tokens, light + dark theming, responsive layout               |
| `app.js`         | Planner logic: reverse planning, heatmap, exports, state persistence |
| `assets/favicon.svg` | Favicon                                                          |
| `push.sh`        | Commit + push to GitHub                                              |
| `deploy.sh`      | Deploy to Cloudflare Pages via Wrangler                              |
| `wrangler.toml`  | Cloudflare Pages config                                              |

## Ship it

One-time setup:

1. **GitHub**
   - Create an empty repo at <https://github.com/new>.
   - Open `push.sh` and replace `<YOUR_GITHUB_REPO_URL>` with your repo's URL (SSH or HTTPS).
2. **Cloudflare**
   - `npm i -g wrangler` (or rely on `npx wrangler`).
   - `wrangler login` — approves your Cloudflare account in a browser window.
   - Open `deploy.sh` and adjust `PROJECT_NAME` if you want a slug other than `ia-planner`.
3. `chmod +x push.sh deploy.sh`

Then:

```bash
# Version-control your changes
./push.sh "initial commit"

# Ship to Cloudflare Pages (production)
./deploy.sh
# …or as an isolated preview deploy
./deploy.sh preview
```

Your site will be live at `https://<PROJECT_NAME>.pages.dev`.

## Accessibility

- Single `<h1>`, heading hierarchy enforced.
- Semantic landmarks: `<header>`, `<nav>`, `<main>`, `<section>`, `<footer>`.
- Every input has an associated label, grouped where appropriate.
- `.skip-link` as first focusable element.
- All interactive targets ≥ 44 × 44 px.
- Color contrast verified ≥ 4.5:1 for body text, ≥ 3:1 for UI indicators (both modes).
- `:focus-visible` ring at 3 px, 3:1+ contrast against any surface.
- `prefers-reduced-motion` respected.
- `prefers-color-scheme` honored, plus a manual toggle.
- Heatmap cells are keyboard-focusable with `title` + `aria-label` descriptions.
