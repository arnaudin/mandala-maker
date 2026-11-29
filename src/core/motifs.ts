import {
  annulusPath,
  archPath,
  circlePath,
  diamondPath,
  lensPath,
  lerp,
  pieSectorPath,
  pointedPetalPath,
  pt,
  roundedPetalPath,
  sectorPath,
  spikePath,
  teardropPath,
} from './geometry';
import { RNG, chance, range } from './rng';

/** One closed, colorable region. */
export interface Cell {
  d: string;
  /** color role: 'base' | 'layer' | 'accent' | 'band' | 'bg' */
  role: string;
  motif: string;
  ring: number;
  index: number;
  evenodd?: boolean;
  /** resolved fill color (assigned by the composer) */
  fill?: string;
}

export interface RingSpec {
  index: number;
  r0: number;
  r1: number;
  count: number;
  /** phase offset in cell-steps (0 or 0.5) */
  phase: number;
  complexity: 'low' | 'medium' | 'high';
  /** angular shear at r1 in radians (pinwheel mode); 0/absent = mirror-symmetric */
  skew?: number;
  /** partial mandala: only cells whose center falls in [arcStart, arcEnd] */
  arcStart?: number;
  arcEnd?: number;
}

export type MotifShape = 'pointed' | 'rounded' | 'flat';

export interface MotifDef {
  id: string;
  family: string;
  shape: MotifShape;
  /** minimum radial thickness in px for this motif to look good */
  minBand: number;
  outerOk: boolean;
  build(spec: RingSpec, rng: RNG): Cell[];
}

const TWO_PI = Math.PI * 2;

function angles(spec: RingSpec): number[] {
  const step = TWO_PI / spec.count;
  const skew = spec.skew ?? 0;
  // sheared cells lean toward one boundary — widen that side's margin
  const mLo = step * 0.45 + Math.max(0, -skew);
  const mHi = step * 0.45 + Math.max(0, skew);
  const out: number[] = [];
  for (let i = 0; i < spec.count; i++) {
    let a = (i + spec.phase) * step;
    if (spec.arcStart != null && spec.arcEnd != null) {
      while (a > Math.PI) a -= TWO_PI;
      if (a < spec.arcStart + mLo - 1e-9 || a > spec.arcEnd - mHi + 1e-9) continue;
    }
    out.push(a);
  }
  return out;
}

const sk = (spec: RingSpec): number => spec.skew ?? 0;

function cell(spec: RingSpec, motif: string, i: number, d: string, role = 'base'): Cell {
  return { d, role, motif, ring: spec.index, index: i };
}

export const MOTIFS: MotifDef[] = [
  {
    id: 'pointed-petal',
    family: 'petal',
    shape: 'pointed',
    minBand: 14,
    outerOk: true,
    build(spec, rng) {
      const step = TWO_PI / spec.count;
      const halfw = step * range(rng, 0.42, 0.52);
      const layered = spec.complexity !== 'low' && chance(rng, 0.75);
      const cells: Cell[] = [];
      angles(spec).forEach((a, i) => {
        cells.push(cell(spec, this.id, i, pointedPetalPath(spec.r0, spec.r1, a, halfw, sk(spec))));
        if (layered) {
          const inR0 = lerp(spec.r0, spec.r1, 0.14);
          const inR1 = lerp(spec.r0, spec.r1, 0.72);
          // inner layer shears against the same r0..r1 frame so it nests correctly
          const innerSkew = sk(spec) * ((inR1 - spec.r0) / (spec.r1 - spec.r0)) * 0.8;
          cells.push(
            cell(spec, this.id, i, pointedPetalPath(inR0, inR1, a, halfw * 0.55, innerSkew), 'layer'),
          );
        }
      });
      return cells;
    },
  },
  {
    id: 'rounded-petal',
    family: 'petal',
    shape: 'rounded',
    minBand: 14,
    outerOk: true,
    build(spec, rng) {
      const step = TWO_PI / spec.count;
      const halfw = step * range(rng, 0.4, 0.5);
      const layered = spec.complexity === 'high' && chance(rng, 0.6);
      const cells: Cell[] = [];
      angles(spec).forEach((a, i) => {
        cells.push(cell(spec, this.id, i, roundedPetalPath(spec.r0, spec.r1, a, halfw, sk(spec))));
        if (layered) {
          const inR1 = lerp(spec.r0, spec.r1, 0.66);
          const innerSkew = sk(spec) * 0.66;
          cells.push(
            cell(spec, this.id, i, roundedPetalPath(spec.r0, inR1, a, halfw * 0.6, innerSkew), 'layer'),
          );
        }
      });
      return cells;
    },
  },
  {
    id: 'teardrop',
    family: 'drop',
    shape: 'rounded',
    minBand: 14,
    outerOk: false,
    build(spec, rng) {
      const step = TWO_PI / spec.count;
      const halfw = step * range(rng, 0.3, 0.4);
      const tipOut = chance(rng, 0.7);
      const dotToo = spec.complexity !== 'low' && chance(rng, 0.5);
      const cells: Cell[] = [];
      angles(spec).forEach((a, i) => {
        cells.push(
          cell(spec, this.id, i, teardropPath(spec.r0, spec.r1, a, halfw, tipOut, sk(spec))),
        );
        if (dotToo) {
          const rBulb = tipOut ? lerp(spec.r0, spec.r1, 0.28) : lerp(spec.r0, spec.r1, 0.72);
          const bulbAngle = a + sk(spec) * ((rBulb - spec.r0) / (spec.r1 - spec.r0));
          const c = pt(rBulb, bulbAngle);
          const rd = (spec.r1 - spec.r0) * 0.1;
          cells.push(cell(spec, this.id, i, circlePath(rd, c.x, c.y), 'accent'));
        }
      });
      return cells;
    },
  },
  {
    id: 'diamond',
    family: 'geo',
    shape: 'pointed',
    minBand: 10,
    outerOk: false,
    build(spec, rng) {
      const step = TWO_PI / spec.count;
      const halfw = step * range(rng, 0.35, 0.48);
      const cells: Cell[] = [];
      angles(spec).forEach((a, i) => {
        cells.push(cell(spec, this.id, i, diamondPath(spec.r0, spec.r1, a, halfw, sk(spec))));
      });
      return cells;
    },
  },
  {
    id: 'spike',
    family: 'geo',
    shape: 'pointed',
    minBand: 10,
    outerOk: true,
    build(spec, rng) {
      const step = TWO_PI / spec.count;
      const halfw = step * range(rng, 0.34, 0.46);
      const cells: Cell[] = [];
      angles(spec).forEach((a, i) => {
        cells.push(cell(spec, this.id, i, spikePath(spec.r0, spec.r1, a, halfw, sk(spec))));
      });
      return cells;
    },
  },
  {
    id: 'dots',
    family: 'dots',
    shape: 'rounded',
    minBand: 6,
    outerOk: false,
    build(spec, rng) {
      const rm = (spec.r0 + spec.r1) / 2;
      const step = TWO_PI / spec.count;
      const maxByArc = rm * step * 0.38;
      const rd = Math.min((spec.r1 - spec.r0) / 2, maxByArc);
      const alt = spec.complexity !== 'low' && chance(rng, 0.5);
      const cells: Cell[] = [];
      angles(spec).forEach((a, i) => {
        const r = alt && i % 2 === 1 ? rd * 0.55 : rd;
        const c = pt(rm, a);
        cells.push(cell(spec, this.id, i, circlePath(r, c.x, c.y)));
      });
      return cells;
    },
  },
  {
    id: 'lens',
    family: 'drop',
    shape: 'rounded',
    minBand: 8,
    outerOk: false,
    build(spec, rng) {
      const step = TWO_PI / spec.count;
      const halfw = step * range(rng, 0.4, 0.5);
      const cells: Cell[] = [];
      angles(spec).forEach((a, i) => {
        cells.push(cell(spec, this.id, i, lensPath(spec.r0, spec.r1, a, halfw, sk(spec))));
      });
      return cells;
    },
  },
  {
    id: 'segmented-band',
    family: 'band',
    shape: 'flat',
    minBand: 8,
    outerOk: true,
    build(spec) {
      const step = TWO_PI / spec.count;
      const cells: Cell[] = [];
      angles(spec).forEach((a, i) => {
        cells.push(
          cell(
            spec,
            this.id,
            i,
            sectorPath(spec.r0, spec.r1, a - step / 2, a + step / 2, sk(spec)),
            'band',
          ),
        );
      });
      return cells;
    },
  },
  {
    id: 'arcade',
    family: 'band',
    shape: 'rounded',
    minBand: 12,
    outerOk: true,
    build(spec, rng) {
      const step = TWO_PI / spec.count;
      const halfw = step * range(rng, 0.4, 0.48);
      const cells: Cell[] = [];
      angles(spec).forEach((a, i) => {
        cells.push(cell(spec, this.id, i, archPath(spec.r0, spec.r1, a, halfw, sk(spec))));
      });
      return cells;
    },
  },
];

/** Thin plain ring band (separator / border); partial arc when a0/a1 given. */
export function bandCell(
  ring: number,
  r0: number,
  r1: number,
  a0?: number,
  a1?: number,
): Cell {
  if (a0 != null && a1 != null) {
    return { d: sectorPath(r0, r1, a0, a1), role: 'band', motif: 'band', ring, index: 0 };
  }
  return {
    d: annulusPath(r0, r1),
    role: 'band',
    motif: 'band',
    ring,
    index: 0,
    evenodd: true,
  };
}

export interface MedallionOpts {
  arcStart?: number;
  arcEnd?: number;
  /** signed skew as a fraction of the petal step (pinwheel mode) */
  skewFrac?: number;
}

/** Center medallion: backing disc + petal flower + core dot. */
export function buildMedallion(
  radius: number,
  symmetry: number,
  rng: RNG,
  opts: MedallionOpts = {},
): Cell[] {
  const partial = opts.arcStart != null && opts.arcEnd != null;
  const cells: Cell[] = [];
  cells.push({
    d: partial ? pieSectorPath(radius, opts.arcStart!, opts.arcEnd!) : circlePath(radius),
    role: 'band',
    motif: 'medallion',
    ring: 0,
    index: 0,
  });
  const petalCount = Math.max(6, Math.min(symmetry, 12));
  const step = TWO_PI / petalCount;
  const coreR = radius * range(rng, 0.26, 0.34);
  const halfw = step * range(rng, 0.42, 0.5);
  const rounded = chance(rng, 0.4);
  const skew = (opts.skewFrac ?? 0) * step;
  const mLo = step * 0.45 + Math.max(0, -skew);
  const mHi = step * 0.45 + Math.max(0, skew);
  for (let i = 0; i < petalCount; i++) {
    let a = i * step;
    if (partial) {
      if (a > Math.PI) a -= TWO_PI;
      if (a < opts.arcStart! + mLo - 1e-9 || a > opts.arcEnd! - mHi + 1e-9) continue;
    }
    const d = rounded
      ? roundedPetalPath(coreR * 0.9, radius * 0.92, a, halfw, skew)
      : pointedPetalPath(coreR * 0.9, radius * 0.92, a, halfw, skew);
    cells.push({ d, role: 'base', motif: 'medallion', ring: 0, index: i + 1 });
  }
  cells.push({
    d: partial ? pieSectorPath(coreR, opts.arcStart!, opts.arcEnd!) : circlePath(coreR),
    role: 'accent',
    motif: 'medallion',
    ring: 0,
    index: petalCount + 1,
  });
  return cells;
}
