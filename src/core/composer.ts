import { circlePath, pieSectorPath } from './geometry';
import { Cell, MOTIFS, MotifDef, MotifShape, RingSpec, bandCell, buildMedallion } from './motifs';
import { PALETTES, Palette, getPalette, shade } from './palettes';
import { RNG, chance, mulberry32, pick, range } from './rng';

export type Complexity = 'low' | 'medium' | 'high';
export type Style = 'bw' | 'color' | 'glass';
export type ColorStrategy = 'byRing' | 'alternating' | 'randomSymmetric';
export type Spacing = 'even' | 'crescendo' | 'golden';
export type Rotation = 'mirror' | 'pinwheel';
export type ArcMode = 'full' | 'half' | 'quarter';

export interface MandalaParams {
  symmetry: number;
  rings: number;
  diameter: number;
  complexity: Complexity;
  seed: number;
  style: Style;
  strokeWidth: number;
  themeId: string;
  colorStrategy: ColorStrategy;
  spacing: Spacing;
  /** mirror = classic symmetric; pinwheel = sheared rotational-only motifs */
  rotation: Rotation;
  /** full circle, or a half / quarter mandala (flat cut edges) */
  arc: ArcMode;
  /** Per-ring content seeds: index 0 = medallion, 1..rings = rings.
   *  null/absent entries derive from `seed`. Lets the UI reroll one ring
   *  while every other ring stays byte-identical. */
  ringSeeds?: (number | null)[];
  /** UI lock state, persisted for recall; ignored by the generator. */
  lockedRings?: boolean[];
}

export const DEFAULT_PARAMS: MandalaParams = {
  symmetry: 12,
  rings: 6,
  diameter: 800,
  complexity: 'medium',
  seed: 12345,
  style: 'color',
  strokeWidth: 2,
  themeId: 'peacock',
  colorStrategy: 'byRing',
  spacing: 'even',
  rotation: 'mirror',
  arc: 'full',
};

const TWO_PI = Math.PI * 2;

/** Hydrated params can be stale JSON from an older build, and typed number
 *  fields can hold anything mid-edit. Coerce every field to something sane. */
export function clampParams(p: MandalaParams): MandalaParams {
  const D = DEFAULT_PARAMS;
  const num = (v: unknown, d: number) => (typeof v === 'number' && isFinite(v) ? v : d);
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  const oneOf = <T extends string>(v: unknown, ids: readonly T[], d: T): T =>
    ids.includes(v as T) ? (v as T) : d;
  const rings = clamp(Math.round(num(p.rings, D.rings)), 1, 10);
  return {
    symmetry: clamp(Math.round(num(p.symmetry, D.symmetry)), 3, 64),
    rings,
    diameter: clamp(Math.round(num(p.diameter, D.diameter)), 100, 4000),
    complexity: oneOf(p.complexity, ['low', 'medium', 'high'] as const, D.complexity),
    seed: Math.trunc(num(p.seed, D.seed)), // trunc, not round: matches the old `>>> 0`
    style: oneOf(p.style, ['bw', 'color', 'glass'] as const, D.style),
    strokeWidth: clamp(num(p.strokeWidth, D.strokeWidth), 0, 12),
    themeId: PALETTES.some((t) => t.id === p.themeId) ? p.themeId : D.themeId,
    colorStrategy: oneOf(
      p.colorStrategy,
      ['byRing', 'alternating', 'randomSymmetric'] as const,
      D.colorStrategy,
    ),
    spacing: oneOf(p.spacing, ['even', 'crescendo', 'golden'] as const, D.spacing),
    rotation: oneOf(p.rotation, ['mirror', 'pinwheel'] as const, 'mirror'),
    arc: oneOf(p.arc, ['full', 'half', 'quarter'] as const, 'full'),
    ringSeeds: Array.isArray(p.ringSeeds)
      ? p.ringSeeds.map((v) => (typeof v === 'number' && isFinite(v) ? v : null))
      : undefined,
    lockedRings: Array.isArray(p.lockedRings) ? p.lockedRings.map(Boolean) : undefined,
  };
}

export function defaultRingSeed(seed: number, i: number): number {
  return (seed + 0x9e3779b9 * (i + 1)) >>> 0;
}

interface RingPaint {
  base: string;
  alt: string;
  layer: string;
  accent: string;
  band: string;
}

/** Paint for a stable key (medallion 0, ring i = i, fillers 60+, separators 80+,
 *  borders 90+). Stable keys keep colors put when an unrelated ring rerolls. */
function ringPaint(
  key: number,
  palette: Palette,
  strategy: ColorStrategy,
  colorBase: number,
): RingPaint {
  const n = palette.colors.length;
  const c = (i: number) => palette.colors[((i % n) + n) % n];
  if (strategy === 'randomSymmetric') {
    const r = mulberry32((colorBase + key * 7919) >>> 0);
    const base = Math.floor(r() * n);
    let alt = Math.floor(r() * n);
    if (alt === base) alt = (alt + 2) % n;
    return { base: c(base), alt: c(alt), layer: c(base + 2), accent: c(base + 3), band: c(base + 1) };
  }
  const paint: RingPaint = {
    base: c(key),
    alt: c(key + 3),
    layer: c(key + 2),
    accent: c(key + 3),
    band: c(key + 1),
  };
  if (strategy === 'byRing') paint.alt = paint.base;
  return paint;
}

/** Motif pick constrained to the ring's shape class (set by the master seed,
 *  alternating pointed/rounded so adjacent rings always contrast). */
function chooseMotif(rng: RNG, cls: MotifShape, bandWidth: number, isOuter: boolean): MotifDef {
  let pool = MOTIFS.filter((m) => bandWidth >= m.minBand);
  if (pool.length === 0) pool = MOTIFS.filter((m) => m.id === 'dots' || m.id === 'segmented-band');
  if (isOuter && pool.some((m) => m.outerOk)) pool = pool.filter((m) => m.outerOk);
  let candidates = pool.filter((m) => m.shape === cls);
  if (candidates.length === 0) candidates = pool;
  const weighted: MotifDef[] = [];
  for (const m of candidates) {
    const w = m.family === 'petal' ? 3 : m.family === 'band' ? 1 : 2;
    for (let i = 0; i < w; i++) weighted.push(m);
  }
  return pick(rng, weighted);
}

function cellCount(symmetry: number, rm: number, complexity: Complexity): number {
  const targetArc = complexity === 'low' ? 64 : complexity === 'medium' ? 46 : 34;
  const k = Math.max(1, Math.min(5, Math.round((TWO_PI * rm) / (symmetry * targetArc))));
  return Math.min(symmetry * k, 128);
}

export interface Mandala {
  cells: Cell[];
  params: MandalaParams;
  palette: Palette;
}

export function compose(raw: MandalaParams): Mandala {
  const params = clampParams(raw);
  const seed = params.seed >>> 0;
  const master = mulberry32(seed); // layout + skeleton only — fixed draw order
  const colorBase = (seed ^ 0x2c9277b5) >>> 0;
  const palette = getPalette(params.themeId);
  const N = Math.max(3, Math.round(params.symmetry));
  const R = params.diameter / 2 - Math.max(2, params.strokeWidth * 2);
  const nRings = Math.max(1, params.rings);

  const ringSeedAt = (i: number): number => {
    const v = params.ringSeeds ? params.ringSeeds[i] : null;
    return v == null ? defaultRingSeed(seed, i) : v >>> 0;
  };

  const cells: Cell[] = [];
  let groupIdx = 0;
  const paints: RingPaint[] = [];
  const nextPaint = (key: number): number => {
    paints.push(ringPaint(key, palette, params.colorStrategy, colorBase));
    return groupIdx++;
  };

  // --- Layout (master seed only, fixed draw order) ---
  const minClear = Math.max(4, params.strokeWidth * 2.5);
  // B&W is open line art: keep every region at least ~2.2mm wide when the
  // mandala is printed ~7.5in wide, so neighboring lines never crowd together.
  const lineArt = params.style === 'bw';
  // (measured between stroke centers, so the stroke width is added on top)
  const minFeature = lineArt
    ? Math.max(minClear * 1.6, params.diameter * 0.0115) + params.strokeWidth
    : 0;
  const borderZone = Math.max(10, R * 0.06);
  const contentR = R - borderZone;
  const medallionR = R * range(master, 0.17, 0.23);
  const gapTotal = Math.max((contentR - medallionR) * 0.16, lineArt ? nRings * minFeature : 0);
  const gap = gapTotal / nRings;
  const span = contentR - medallionR - gapTotal;
  const weights: number[] = [];
  for (let i = 0; i < nRings; i++) {
    weights.push(
      params.spacing === 'even'
        ? 1
        : params.spacing === 'crescendo'
          ? 1 + i * 0.35
          : Math.pow(1.618, i / Math.max(1, nRings - 1)),
    );
  }
  const wSum = weights.reduce((a, b) => a + b, 0);

  // Shape class per ring: alternate pointed/rounded, occasional flat band
  const classes: MotifShape[] = [];
  const pointedFirst = master() < 0.5;
  let prevFlat = false;
  for (let i = 0; i < nRings; i++) {
    const flatRoll = master();
    let cls: MotifShape = (i % 2 === 0) === pointedFirst ? 'pointed' : 'rounded';
    if (!prevFlat && flatRoll < 0.15) cls = 'flat';
    prevFlat = cls === 'flat';
    classes.push(cls);
  }
  const sepRolls: number[] = [];
  const fillRolls: number[] = [];
  for (let i = 0; i < nRings; i++) {
    sepRolls.push(master());
    fillRolls.push(master());
  }
  const border2Roll = master();
  // appended after the older draws so mirror/full designs keep their look
  const spinDir = master() < 0.5 ? 1 : -1;

  const rotation = params.rotation ?? 'mirror';
  const arcMode = params.arc ?? 'full';
  const arcStart = arcMode === 'half' ? -Math.PI / 2 : arcMode === 'quarter' ? -Math.PI / 4 : undefined;
  const arcEnd = arcMode === 'half' ? Math.PI / 2 : arcMode === 'quarter' ? Math.PI / 4 : undefined;
  const partial = arcStart != null;

  // --- Background disc ---
  const bgIdx = nextPaint(99);
  cells.push({
    d: partial ? pieSectorPath(R, arcStart!, arcEnd!) : circlePath(R),
    role: 'bg',
    motif: 'background',
    ring: bgIdx,
    index: 0,
  });

  // --- Medallion (ring seed 0) ---
  const medIdx = nextPaint(0);
  const medRng = mulberry32(ringSeedAt(0));
  const medSkewFrac = rotation === 'pinwheel' ? spinDir * range(medRng, 0.35, 0.6) : 0;
  const medallion = buildMedallion(medallionR, N, medRng, {
    arcStart,
    arcEnd,
    skewFrac: medSkewFrac,
  });
  for (const c of medallion) c.ring = medIdx;
  cells.push(...medallion);

  // --- Rings (ring seed i+1 each) ---
  let r = medallionR;
  for (let i = 0; i < nRings; i++) {
    r += gap;
    const thickness = (span * weights[i]) / wSum;
    const r0 = r;
    const r1 = r + thickness;
    r = r1;
    const rngI = mulberry32(ringSeedAt(i + 1));

    // Filler dot chain in the gap below this ring
    if (
      i > 0 &&
      params.complexity !== 'low' &&
      gap >= 7 &&
      fillRolls[i] < (params.complexity === 'high' ? 0.5 : 0.3)
    ) {
      const fIdx = nextPaint(60 + i);
      const spec: RingSpec = {
        index: fIdx,
        r0: r0 - gap * 0.85,
        r1: r0 - gap * 0.15,
        count: cellCount(N, r0 - gap / 2, 'high'),
        phase: 0,
        complexity: params.complexity,
        arcStart,
        arcEnd,
      };
      const dots = MOTIFS.find((m) => m.id === 'dots')!;
      // build even when dropped so rngI's draws (and this ring's motif) stay put
      const dotCells = dots.build(spec, rngI);
      if (!lineArt || gap * 0.7 >= minFeature) cells.push(...dotCells);
    }

    const motif = chooseMotif(rngI, classes[i], thickness, i === nRings - 1);
    const phase = chance(rngI, 0.5) ? 0.5 : 0;
    const count = cellCount(N, (r0 + r1) / 2, params.complexity);
    const skew =
      rotation === 'pinwheel' ? spinDir * range(rngI, 0.4, 0.75) * (TWO_PI / count) : 0;
    const idx = nextPaint(i + 1);
    const spec: RingSpec = {
      index: idx,
      r0,
      r1,
      count,
      phase,
      complexity: params.complexity,
      skew,
      arcStart,
      arcEnd,
    };
    cells.push(...motif.build(spec, rngI));

    // Occasional thin separator band above this ring — only when the gap leaves
    // at least minClear-ish white space on both sides of it
    const sepW = lineArt ? minFeature : Math.min(Math.max(gap * 0.35, minClear), 9);
    if (i < nRings - 1 && gap - sepW >= minClear * 1.6 && sepRolls[i] < 0.5) {
      const bIdx = nextPaint(80 + i);
      cells.push(bandCell(bIdx, r1 + (gap - sepW) / 2, r1 + (gap + sepW) / 2, arcStart, arcEnd));
    }
  }

  // --- Outer border ring(s) in the reserved zone ---
  // band width itself must clear minClear or its two circles read as one fat line
  const bw = Math.min(borderZone * 0.45, Math.max(minClear * 1.2, params.strokeWidth * 2));
  let borderR = contentR + Math.max(minClear, borderZone * 0.2);
  const bIdx = nextPaint(90);
  if (lineArt) {
    // the disc outline is the frame: any band here reads as a double line
    borderR = R;
  } else {
    cells.push(bandCell(bIdx, borderR, Math.min(borderR + bw, R - minClear), arcStart, arcEnd));
    borderR += bw;
  }
  const b2w = Math.max(minClear, bw * 0.5);
  // second band also needs minClear of white before the background disc's edge circle
  if (!lineArt && border2Roll < 0.6 && borderR + minClear + b2w <= R - minClear + 0.5) {
    const b2 = nextPaint(91);
    cells.push(bandCell(b2, borderR + minClear, borderR + minClear + b2w, arcStart, arcEnd));
  }

  // --- Colors ---
  for (const c of cells) {
    if (params.style === 'bw') {
      c.fill = '#ffffff';
      continue;
    }
    if (c.role === 'bg') {
      c.fill = params.style === 'glass' ? shade(palette.bg, -0.4) : palette.bg;
      continue;
    }
    const p = paints[c.ring] ?? paints[0];
    if (c.role === 'base') {
      const even = params.colorStrategy === 'alternating';
      c.fill = even && c.index % 2 === 1 ? p.alt : p.base;
    } else if (c.role === 'layer') c.fill = p.layer;
    else if (c.role === 'accent') c.fill = p.accent;
    else c.fill = p.band;
  }

  return { cells, params, palette };
}
