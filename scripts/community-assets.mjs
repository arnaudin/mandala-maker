// Builds the Figma Community listing art from the real generator:
//   community/cover.svg (1920×1080 thumbnail), community/icon.svg (128×128),
//   community/carousel-*.svg (1920×1080) and community/social-preview.svg (1280×640),
// then rasterizes each one to PNG with headless Chrome.
// Run after `npm run build`:  node scripts/community-assets.mjs
// Pass --svg-only to skip rasterizing (or if Chrome isn't installed).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'community');
fs.mkdirSync(out, { recursive: true });

const src = fs.readFileSync(path.join(root, 'dist/core.iife.js'), 'utf8');
const { generate, DEFAULT_PARAMS } = new Function(`${src}; return MandalaCore;`)();

const mandala = (params) => generate({ ...DEFAULT_PARAMS, diameter: 800, ...params }).svg;

/** Place a mandala SVG inside a parent SVG as a nested <svg>, `w` wide. */
function placeSvg(svg, x, y, w) {
  const [vx, vy, vw, vh] = /viewBox="([^"]+)"/.exec(svg)[1].split(' ').map(Number);
  const h = (w * vh) / vw;
  const inner = svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  return { h, el: `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${vx} ${vy} ${vw} ${vh}">${inner}</svg>` };
}
const place = (params, x, y, w) => placeSvg(mandala(params), x, y, w);

const font = `Inter, -apple-system, 'SF Pro Display', 'Helvetica Neue', Helvetica, Arial, sans-serif`;
const BG = '#12131a';
const FG = '#f4efe6';
const MUTED = '#a9a6b8';
const ACCENT = '#2563eb';
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

const text = (x, y, s, { size = 34, weight = 400, fill = FG, anchor = 'middle', spacing = 0 } = {}) =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="${font}" font-size="${size}" font-weight="${weight}" fill="${fill}" letter-spacing="${spacing}">${esc(s)}</text>`;

const page = (w, h, body) =>
  [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`,
    `<rect width="${w}" height="${h}" fill="${BG}"/>`,
    ...body,
    '</svg>',
  ].join('\n');

/** A slide with a title, a subtitle and a row of captioned mandalas. */
function rowSlide(title, subtitle, items, { D = 500, top = 360, captionGap = 70, align = 'center' } = {}) {
  const W = 1920;
  const gapX = (W - items.length * D) / (items.length + 1);
  const body = [
    text(W / 2, 170, title, { size: 80, weight: 700, spacing: -1 }),
    text(W / 2, 240, subtitle, { size: 36, fill: MUTED }),
  ];
  const placed = items.map((it, i) => {
    const x = gapX + i * (D + gapX);
    const p = place(it.params, x, 0, D);
    return { ...it, x, p };
  });
  const tallest = Math.max(...placed.map((it) => it.p.h));
  for (const it of placed) {
    const y = top + (align === 'bottom' ? tallest - it.p.h : (tallest - it.p.h) / 2);
    body.push(place(it.params, it.x, y, D).el);
    body.push(text(it.x + D / 2, top + tallest + captionGap, it.label, { size: 34, weight: 600 }));
    if (it.note) body.push(text(it.x + D / 2, top + tallest + captionGap + 46, it.note, { size: 26, fill: MUTED }));
  }
  return page(W, 1080, body);
}

const files = {};

// ---- Thumbnail (cover): one mandala per style ----
files.cover = rowSlide(
  'Mandala Maker',
  'Editable vector mandalas. Recolor any shape by hand.',
  [
    { label: 'Full color', params: { seed: 4964, style: 'color', themeId: 'jewel', colorStrategy: 'alternating' } },
    { label: 'Stained glass', params: { seed: 6946, style: 'glass', themeId: 'peacock' } },
    { label: 'Line art', params: { seed: 1991, style: 'bw' } },
  ],
  { top: 380, captionGap: 78 },
);
// keep the original cover's larger title
files.cover = files.cover
  .replace(/font-size="80" font-weight="700"([^>]*)>Mandala Maker/, 'font-size="96" font-weight="700"$1>Mandala Maker')
  .replace('y="170"', 'y="200"')
  .replace(/y="240"([^>]*font-size="36")/, 'y="272"$1');

// ---- Carousel 1: styles ----
files['carousel-1-styles'] = rowSlide('Three styles', 'Switch any design between them without changing its shapes.', [
  { label: 'Colored', note: '6 palettes, 3 fill patterns', params: { seed: 31415, style: 'color', themeId: 'terracotta', colorStrategy: 'byRing' } },
  { label: 'Stained glass', note: 'Lead lines and a soft glow', params: { seed: 31415, style: 'glass', themeId: 'ocean' } },
  { label: 'Line art', note: 'Black outlines on white', params: { seed: 31415, style: 'bw' } },
]);

// ---- Carousel 2: palettes ----
files['carousel-2-palettes'] = rowSlide(
  'Six palettes',
  'Fill by ring, alternate shapes, or scatter colors symmetrically.',
  [
    ['peacock', 'Peacock', 'byRing'],
    ['terracotta', 'Terracotta', 'alternating'],
    ['ocean', 'Ocean', 'randomSymmetric'],
    ['sunset', 'Sunset', 'byRing'],
    ['jewel', 'Jewel', 'alternating'],
    ['pastel', 'Pastel', 'randomSymmetric'],
  ].map(([themeId, label, colorStrategy], i) => ({
    label,
    note: { byRing: 'By ring', alternating: 'Alternating', randomSymmetric: 'Random' }[colorStrategy],
    params: { seed: 2718 + i * 101, style: 'color', themeId, colorStrategy, rings: 5 },
  })),
  { D: 280, top: 400, captionGap: 70 },
);

// ---- Carousel 3: symmetry and mode ----
files['carousel-3-symmetry'] = rowSlide('Mirror or pinwheel', 'Anywhere from 6 to 32 folds of symmetry.', [
  { label: 'Mirror, 8 folds', params: { seed: 808, symmetry: 8, rotation: 'mirror', themeId: 'sunset' } },
  { label: 'Mirror, 20 folds', params: { seed: 2020, symmetry: 20, rotation: 'mirror', themeId: 'peacock' } },
  { label: 'Pinwheel, 10 folds', params: { seed: 1010, symmetry: 10, rotation: 'pinwheel', themeId: 'jewel' } },
], { D: 460, top: 370 });

// ---- Carousel 4: coverage ----
files['carousel-4-coverage'] = rowSlide('Full, half or quarter', 'Partial mandalas get flat edges, cropped to fit.', [
  { label: 'Full', params: { seed: 777, arc: 'full', themeId: 'ocean' } },
  { label: 'Half', params: { seed: 777, arc: 'half', themeId: 'ocean' } },
  { label: 'Quarter', params: { seed: 777, arc: 'quarter', themeId: 'ocean' } },
], { D: 500, top: 360, align: 'bottom' });

// ---- Carousel 5: editing ----
{
  const W = 1920;
  const ring = 'ring-3';
  let svg = mandala({ seed: 4242, themeId: 'pastel', colorStrategy: 'byRing', rings: 6 });
  // Recolor one ring the way you would by hand in Figma.
  svg = svg.replace(new RegExp(`(<g id="${ring}">)([\\s\\S]*?)(</g>)`), (_, a, b, c) =>
    a + b.replace(/fill="#[0-9a-fA-F]{3,8}"/g, `fill="${ACCENT}"`) + c,
  );
  const D = 740;
  const x = 1090;
  const y = 180;
  const bullets = [
    ['Click any shape', 'to recolor it, or a ring group', 'to recolor a whole ring.'],
    ['Reroll or lock rings', 'to change one ring at a time', 'and keep the rest.'],
    ['Update in place', 'to change settings and keep', 'the colors you set by hand.'],
  ];
  const body = [
    text(140, 260, 'Every shape is', { size: 80, weight: 700, anchor: 'start', spacing: -1 }),
    text(140, 355, 'its own vector', { size: 80, weight: 700, anchor: 'start', spacing: -1 }),
  ];
  bullets.forEach(([b, l1, l2], i) => {
    const by = 500 + i * 150;
    body.push(`<rect x="140" y="${by - 24}" width="18" height="18" rx="4" fill="${ACCENT}"/>`);
    body.push(text(180, by, `${b} ${l1}`, { size: 36, anchor: 'start', fill: MUTED }).replace(esc(b), `<tspan font-weight="700" fill="${FG}">${esc(b)}</tspan>`));
    body.push(text(180, by + 48, l2, { size: 36, anchor: 'start', fill: MUTED }));
  });
  body.push(placeSvg(svg, x, y, D).el);
  // Figma-style selection box with a layer label
  body.push(`<rect x="${x - 6}" y="${y - 6}" width="${D + 12}" height="${D + 12}" fill="none" stroke="#0d99ff" stroke-width="3"/>`);
  for (const [cx, cy] of [[x - 6, y - 6], [x + D + 6, y - 6], [x - 6, y + D + 6], [x + D + 6, y + D + 6]]) {
    body.push(`<rect x="${cx - 8}" y="${cy - 8}" width="16" height="16" fill="#ffffff" stroke="#0d99ff" stroke-width="3"/>`);
  }
  body.push(`<rect x="${x - 6}" y="${y - 58}" width="210" height="44" rx="6" fill="#0d99ff"/>`);
  body.push(text(x + 99, y - 26, 'Mandala 4242', { size: 26, weight: 600, fill: '#ffffff' }));
  body.push(text(x + D / 2, y + D + 80, 'Ring 3 recolored by hand, kept on update', { size: 30, fill: MUTED }));
  files['carousel-5-editing'] = page(W, 1080, body);
}

// ---- Social preview for GitHub (1280×640) ----
{
  const W = 1280;
  const H = 640;
  const D = 330;
  const items = [
    { seed: 4964, style: 'color', themeId: 'jewel', colorStrategy: 'alternating' },
    { seed: 6946, style: 'glass', themeId: 'peacock' },
    { seed: 1991, style: 'bw' },
  ];
  const gapX = (W - items.length * D) / (items.length + 1);
  files['social-preview'] = page(W, H, [
    text(W / 2, 130, 'Mandala Maker', { size: 72, weight: 700, spacing: -1 }),
    text(W / 2, 185, 'Editable vector mandalas for Figma', { size: 30, fill: MUTED }),
    ...items.map((p, i) => place(p, gapX + i * (D + gapX), 250, D).el),
  ]);
}

// ---- Icon: simple, low-detail mandala that still reads at 128px ----
files.icon = [
  '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">',
  `<rect width="128" height="128" fill="${BG}"/>`,
  place(
    { seed: 20, symmetry: 8, rings: 3, complexity: 'low', style: 'color', themeId: 'sunset', strokeWidth: 6, diameter: 600 },
    8, 8, 112,
  ).el,
  '</svg>',
].join('\n');

const sizes = { icon: [128, 128], 'social-preview': [1280, 640] };
for (const [name, svg] of Object.entries(files)) fs.writeFileSync(path.join(out, `${name}.svg`), svg);
console.log(`wrote ${Object.keys(files).length} SVGs to community/`);

// ---- Rasterize ----
const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
if (process.argv.includes('--svg-only') || !fs.existsSync(chrome)) {
  console.log('skipped PNGs (pass no flags, with Google Chrome installed, to rasterize)');
} else {
  for (const name of Object.keys(files)) {
    const [w, h] = sizes[name] ?? [1920, 1080];
    execFileSync(chrome, [
      '--headless=new',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      `--window-size=${w},${h}`,
      `--screenshot=${path.join(out, `${name}.png`)}`,
      `file://${path.join(out, `${name}.svg`)}`,
    ], { stdio: 'ignore' });
  }
  console.log('wrote the matching PNGs');
}
