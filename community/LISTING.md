# Mandala Maker: Figma Community listing

**Status:** submitted Dec 18, 2026; in review with Figma. Plugin ID
`1715986213224969078`; the listing will be at
[figma.com/community/plugin/1715986213224969078](https://www.figma.com/community/plugin/1715986213224969078).

Playground: [Mandala Maker playground](https://www.figma.com/design/fjh1pVqZ2JSvMMDPBRFVuy).

Paste-ready copy for the Publish plugin modal (Figma desktop > Plugins > Manage plugins >
⋯ next to Mandala Maker > Publish). Images are in this folder; regenerate them with
`node scripts/community-assets.mjs` after `npm run build`.

---

## 1. Describe your resource

**Name**

```
Mandala Maker
```

**Tagline**

```
Editable vector mandalas where every shape is its own layer
```

Alternates:
- `Generate editable vector mandalas in Figma`
- `Radial vector mandalas you can recolor shape by shape`

**Category:** Design tools

**Description** (plain-text formatting, so it pastes cleanly whether or not the editor
parses Markdown)

```
Mandala Maker builds radial vector mandalas from concentric rings of repeating shapes. Tweak the controls with a live preview, then drop the result onto your canvas.

Every petal, dot, and band is inserted as its own closed vector layer, grouped by ring, so you can click any shape (or a whole ring) and recolor it.

STYLES
• Colored: 6 color palettes with ring-based, alternating, or symmetric random fills.
• Stained glass: jewel tones on a dark background with heavy lead lines and a subtle glow and vignette overlay (locked by default so you can still click the shapes underneath).
• Line art: black outlines on white, spaced so neighboring lines never crowd together.

CONTROLS
• 6 to 32 folds of symmetry, 3 to 10 rings, and low, medium, or high detail.
• Mirror mode (classic symmetry) or Pinwheel mode (rotational sweep).
• Full circle, half mandala, or quarter fan.
• Even, crescendo, or golden-ratio ring spacing.

EDITING AND ITERATION
• Shuffle generates a new seed; entering the same seed always reproduces the exact same mandala.
• Reroll individual rings, or lock the ones you want to keep before shuffling.
• History keeps your last 8 designs so you can jump back if you shuffle past something good.
• Select an existing mandala (or click "Edit mandala" in the right panel) to load its settings back into the plugin and update it in place. Any colors you changed by hand are kept.

PRIVACY
Runs locally in your file. No network requests, accounts, or analytics.
```

**Tags** (up to 12)

```
mandala, generative, pattern, geometry, symmetry, radial, ornament, stained glass, line art, illustration, vector, background
```

**Release notes (v1.0.0)**

```
Initial release with 3 styles, 6 palettes, mirror and pinwheel modes, full, half and quarter coverage, per-ring reroll and lock, history, and update in place that keeps your manual colors.
```

## 2. Choose some images

| Slot | File | Size |
|---|---|---|
| Icon | `icon.png` | 128 × 128 |
| Thumbnail | `cover.png` | 1920 × 1080 |
| Carousel 1 | `carousel-1-styles.png` | 1920 × 1080 |
| Carousel 2 | `carousel-2-palettes.png` | 1920 × 1080 |
| Carousel 3 | `carousel-3-symmetry.png` | 1920 × 1080 |
| Carousel 4 | `carousel-4-coverage.png` | 1920 × 1080 |
| Carousel 5 | `carousel-5-editing.png` | 1920 × 1080 |

Every mandala is real plugin output from `dist/core.iife.js`; the script only lays it out
and adds the titles. In carousel 5, one ring is recolored the way you would by hand in
Figma, and the selection box is drawn on top. `social-preview.png` (1280 × 640) is for
the GitHub repo, not the listing.

Optional, worth adding later:
- **Carousel 6:** a real Figma screenshot of a generated mandala selected, with the
  **Edit mandala** button visible in the properties panel. Only a real capture can show it.
- **Playground file:** done, see the link at the top. Getting started steps, a "Try it out" slot and six examples. Insert
  the "Try it out" mandala with the **published** plugin, so its Edit mandala button works
  for people who open the file, then delete the dashed box and the yellow note.

## 3. Data security (optional form)

The form's wording may vary; these are the facts to answer from:

- **Network access:** none. The manifest sets `networkAccess.allowedDomains` to
  `["none"]`, so Figma should label it *No access to network*.
- **Makes network requests:** no.
- **User authentication:** no. No accounts or sign-in, no payments.
- **Stores data:** yes, locally only. The settings used for each mandala (symmetry, seed,
  theme name, and similar values) are saved on that frame as plugin data
  (`setPluginData`) so it can be edited later. That data stays in the user's file.
- **Collects, stores externally, or transmits user data:** no. No analytics or
  telemetry, no third-party services.
- **Reads:** only the current selection, to check whether it's a mandala Mandala Maker
  created.
- **Writes:** new frames of vector shapes on the current page, or a regenerated frame in
  place of the selected one.
- **Who built it:** solo developer.

## 4. Add the final details

- **Publish to:** Community
- **Publish as:** yourself (or your team)
- **Support contact:** an email address you're fine showing publicly. As of Dec 2026
  Figma only accepts an email here, not a URL. Point people to
  `https://github.com/arnaudin/mandala-maker/issues` in the description if you like.
- **Testing video link (required, reviewers only):** a 1 to 2 minute screen recording in
  Figma desktop: open the plugin, change a few controls, Shuffle, reroll one ring, Insert,
  recolor a cell by hand, select the mandala, click **Edit mandala**, change a setting,
  **Update selected** and show the recolor survived. No sign-in to show. Host it anywhere
  a reviewer can open without an account (unlisted YouTube, Loom, or a Drive link set to
  anyone with the link).
- **Network access label:** confirm it shows *No access to network*
- **Comments:** allow (recommended for a free plugin; it's where people post requests)

## 5. Publish checklist: read before clicking Publish

1. **Two-factor authentication** must be enabled on your Figma account.
2. **Build is current:** `npm run build` if `src/` changed since the last build.
3. **Test in Figma desktop:** insert a mandala, recolor a cell by hand, select it, click
   **Edit mandala**, change a setting, and **Update selected**. Check the recolor survived.
4. **Plugin id.** Figma issues the real id at publish. Put it in `manifest.json` and
   never change it after that. Frames made during development used the local id, so the
   published plugin can't read their settings and their **Edit mandala** button won't
   work. Regenerate any frames you want to keep editable with the published version.
5. Upload images, paste copy, submit. Figma reviews Community plugins before listing.
   The data-security answers are reviewed separately and can take up to two weeks.
