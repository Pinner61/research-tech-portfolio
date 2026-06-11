# Tejas Sharma — Portfolio

Single-page portfolio: ASU Computer Science · machine learning · sustainability &
climate data · scientific computing · computational molecular design.

## Structure

```
site/
├── index.html        # all page content (edit text here)
├── css/style.css     # all styles (colors are CSS variables at the top)
├── js/main.js        # navigation, scroll-spy, reveal animations, canvas background
└── assets/
    ├── bg_hero.jpg       # hero plate: city + data grid
    ├── bg_research.jpg   # research plate: city -> molecular/DNA blend
    ├── bg_texture.jpg    # subtle texture behind cards
    └── bg_contact.jpg    # contact plate: city lights + molecular network
```

## Run locally

Option 1: double-click `index.html`.
Option 2 (recommended): from this folder run

    python3 -m http.server 8000

then open http://localhost:8000

## Deploy (free static hosting)

- **Netlify**: go to https://app.netlify.com/drop and drag this whole folder in. Done.
- **Vercel**: install the CLI (`npm i -g vercel`), run `vercel` inside this folder,
  choose "Other" as the framework.
- **GitHub Pages**: push this folder's contents to a repository, then enable
  Pages (Settings → Pages → Deploy from branch → main, root).

## Editing

- **Text/content**: everything is plain HTML in `index.html`. Project cards are
  `<article class="proj">` blocks — copy/delete/reorder freely. Timeline items,
  certifications, and skills work the same way.
- **Colors**: CSS variables at the top of `css/style.css`
  (`--teal`, `--green`, `--cyan`, `--gold`, `--base`).
- **Backgrounds**: swap any JPG in `assets/` (keep the same filename), or change
  the `--p-*` variables at the very top of `css/style.css`. To use a video loop
  later, add a `<video autoplay muted loop playsinline>` inside `.bg-stack` in
  `index.html` and remove the matching plate div.
- **Contact links**: search `index.html` for `mailto:` and `linkedin.com`.

## Accessibility / performance

- Respects `prefers-reduced-motion` (animation stops, static background).
- Keyboard-focus rings on buttons; semantic HTML; mobile responsive.
- Total weight ≈ 300 KB; no build step, no dependencies, fully static.
