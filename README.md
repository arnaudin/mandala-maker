# Mandala Maker

![Mandala Maker: editable vector mandalas in three styles](community/cover.png)

**Generate editable vector mandalas in Figma.**

[![Figma Community](https://img.shields.io/badge/Figma_Community-Install-0D99FF?logo=figma&logoColor=white)](https://www.figma.com/community/plugin/1715986213224969078)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![Playground](https://img.shields.io/badge/Figma-Playground_file-A259FF?logo=figma&logoColor=white)](https://www.figma.com/design/fjh1pVqZ2JSvMMDPBRFVuy)

Mandala Maker builds radial mandalas from concentric rings of repeating shapes. Every cell
is a **closed path** that becomes an individually selectable vector in Figma, grouped by
ring, so you can recolor any cell (or a whole ring) after generation.

- **Three styles:** Colored, Stained glass, and black-and-white Line art.
- **Six palettes** and three ways to fill them: by ring, alternating, or symmetric random.
- **Mirror or pinwheel** symmetry, 6 to 32 folds, as a full circle, half or quarter fan.
- **Reroll or lock single rings** and keep the rest of the design exactly as it was.
- **Update in place:** change the settings later and keep the colors you picked.
- **Reproducible:** the same seed and settings always give the same mandala.

| | |
|---|---|
| ![Three styles](community/carousel-1-styles.png) | ![Six palettes](community/carousel-2-palettes.png) |
| ![Mirror or pinwheel](community/carousel-3-symmetry.png) | ![Every shape is its own vector](community/carousel-5-editing.png) |

Inspired by [Breno Bitencourt's geometric mandalas](https://www.behance.net/gallery/20923545/Mandala):
one wedge, mirrored and rotated N times, in concentric rings of repeated motifs, fully
automated here.

## Install

- **From the Figma Community:** [Mandala Maker](https://www.figma.com/community/plugin/1715986213224969078)
  (in review with Figma; the link works once the listing is approved). Open it in any
  design file and run it from the Plugins menu.
- **Try it first:** duplicate the [Mandala Maker playground](https://www.figma.com/design/fjh1pVqZ2JSvMMDPBRFVuy).
- **From source:** see [Development](#development).

## Using the plugin

- Tweak **Symmetry, Rings, Complexity, Spacing, Stroke, Size**; the preview updates live.
- **Style**: *Colored*, *Glass* (stained glass: dark ground, lead lines, and a glow and
  vignette overlay that arrives locked so cell clicks pass through), or *B&W* (black
  outlines on white, spaced so neighboring lines never crowd together).
- **Mode**: *Mirror* (classic symmetric) or *Pinwheel* (sheared, rotational-only motifs).
- **Coverage**: *Full*, *Half* (flat bottom edge), or *Quarter* (90° fan); the canvas
  crops to fit.
- **Shuffle** rerolls the seed; the same seed and settings always reproduce the same mandala.
- **Reroll / lock chips** (`C` = center medallion, `1…n` = rings): click a number to reroll
  just that ring, and every other ring stays byte-identical. Click the padlock to lock a
  ring; once anything is locked, Shuffle keeps the layout skeleton and rerolls only
  unlocked rings.
- **History** shows thumbnails of your last 8 designs before each shuffle or reroll.
  Click one to go back to it (full state, including ring seeds and locks).
- **Insert into Figma** places it at the viewport center as `Mandala <seed>` with layers
  grouped per ring. Click any cell to change its fill by hand.
- **Update in place**: while a generated mandala (or anything inside it) is selected, the
  button becomes *Update selected*. It regenerates that frame with your current settings
  and keeps any fills you changed by hand on cells that still exist (matched by ring and
  cell name). An *Insert new* button appears next to it, for when you'd rather add a new
  mandala than replace the selected one. Selecting a mandala also loads its settings into
  the panel, the same as the *Edit mandala* relaunch button in the properties panel.

> **Plugin id**: `1715986213224969078`, issued by Figma. **Never change it.** Plugin data and
> relaunch buttons are tied to the id, so frames made with another id lose their stored
> settings and their **Edit mandala** button.

## Development

### Build and import

```sh
npm install
npm run build     # builds dist/code.js, dist/ui.html, dist/core.iife.js
```

Then in **Figma desktop**: Plugins > Development > **Import plugin from manifest…** and
pick `manifest.json` in this folder. Run it from Plugins > Development > Mandala Maker.

### Dev gallery (no Figma needed)

```sh
npm run build
python3 -m http.server 8143   # then open http://localhost:8143/preview/gallery.html
```

It renders 12 seeds in two styles and runs automated checks: determinism (same seed gives
byte-identical SVG), every path closed with `Z`, and no zero-area cells.

### Listing images

```sh
npm run build
node scripts/community-assets.mjs
```

This writes the thumbnail, icon, carousel slides and GitHub social preview to
`community/` as SVG, then rasterizes them to PNG with headless Google Chrome.

### Architecture

One pure geometry core (`src/core/`) produces an SVG string. The plugin UI shows that SVG
as the live preview; `main.ts` inserts the *same* string via `figma.createNodeFromSvg()`,
so the preview matches the output exactly.

- `rng.ts`: seeded PRNG (mulberry32). Geometry and colors use separate streams, so the
  design stays identical when you switch themes or styles on the same seed.
- `geometry.ts`: closed-path builders (petals, drops, diamonds, spikes, lenses, arches, annuli)
- `motifs.ts`: the motif library; each motif maps a ring spec to cells
- `composer.ts`: params (with defensive clamping) to cells. Radii layout, motif choice
  (adjacent rings alternate pointed and rounded shapes, with the occasional flat band),
  k×N cell counts, filler dot chains, separator and border bands, color assignment
- `palettes.ts`: 6 color themes
- `svg.ts`: cells to an SVG string with per-ring `<g>` groups

## License and privacy

MIT, see [LICENSE](LICENSE). No third-party code is bundled; the only dependencies are
build tools (esbuild, TypeScript, Figma's type definitions) that never ship. The seeded
random number generator is Tommy Ettinger's public-domain mulberry32.

The plugin declares no network access and collects nothing: no analytics, no accounts,
no third-party services. It reads only the current selection (to recognize mandalas it
made) and writes only the frames it creates. Each frame carries its own settings as
plugin data so it can be reopened, and that data stays in the Figma file.
