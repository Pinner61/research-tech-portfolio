# Tejas Sharma — Portfolio (v3)

Single-page portfolio with a custom WebGL background that morphs **terrain →
city → molecular lattice → DNA helix** as you scroll, an SVG urban-sustainability
cityscape (solar arrays, wind turbines, transit, parks) that rises and dissolves
across the same arc, and a magical custom cursor (glow halo, spring ring, sparkle
trail, click bursts, magnetic buttons).

## Structure
```
tejas-portfolio-v3/
├── index.html        # all content (edit text here)
├── css/style.css     # styles — palette = CSS vars at top
├── js/main.js        # WebGL engine + cursor + cityscape + navigation
└── README.md
```

## Tech
- **Raw WebGL** (no dependencies): fluid fbm-noise gradient shader + ~7,000 GPU
  particles with 4 morph targets blended by scroll, additive glow, cursor
  repulsion, slow orbital camera.
- **GSAP + ScrollTrigger** load from cdnjs as progressive enhancement (hero
  parallax, header skew-ins, alternating card slides). Site is fully animated
  without them — vanilla fallbacks cover everything.
- **SVG cityscape**: 3 depth layers, solar-panel rooftops, 2 wind turbines with
  spinning blades, transit pod that glides along the track, ~150 procedurally-
  seeded twinkling windows. Opacity envelope peaks across about/research/projects.
- **Magical cursor**: spring-loaded ring, glow halo, sparkle trail (110-particle
  pool), click bursts + ripple rings, magnetic pull on buttons. Touch devices
  skip all of it automatically.
- Adaptive quality (particle count steps down if frames run slow), DPR cap,
  `prefers-reduced-motion` support.

## Run locally
Double-click `index.html`, or for a local server:
    python3 -m http.server 8000
Then open http://localhost:8000

## Deploy (free, static)
- **Netlify**: drag this folder onto https://app.netlify.com/drop
- **Vercel**: run `vercel` inside the folder (framework: Other)
- **GitHub Pages**: push contents to a repo → Settings → Pages → main branch

## Editing
- **Text**: plain HTML in `index.html`. Project cards = `.pcard` blocks.
- **Colors**: `--teal --green --cyan --gold --base` at top of `css/style.css`.
- **Particle morph shapes**: see `targets()` in `js/main.js` — A=terrain, B=city,
  C=lattice, D=helix.
- **Cityscape**: SVG markup near the top of `index.html`. Buildings, solar
  arrays, turbines, windows — all editable as plain SVG.
- **Stage rail names**: `.rail-stages` in `index.html`.

## Notes
- Fonts (Google Fonts) and GSAP (cdnjs) load over the internet; everything else
  is local. Offline, the site still works with system fonts and vanilla
  animations.
- Contact: email + LinkedIn only (no GitHub or resume links).
