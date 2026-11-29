/**
 * Path-building helpers. All coordinates are centered on (0,0), y-down (SVG).
 * Angle 0 points up (-y); positive angles go clockwise on screen.
 * Every builder returns a CLOSED path (`Z`-terminated).
 *
 * `skew` (radians): angular shear that grows from 0 at r0 to `skew` at r1.
 * 0 keeps shapes mirror-symmetric; nonzero tilts them into pinwheel blades.
 */

export interface Pt {
  x: number;
  y: number;
}

export function pt(r: number, angle: number): Pt {
  return { x: r * Math.sin(angle), y: -r * Math.cos(angle) };
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

const fmt = (n: number): string => {
  const v = Math.round(n * 100) / 100;
  return Object.is(v, -0) ? '0' : String(v);
};

export const P = (p: Pt): string => `${fmt(p.x)} ${fmt(p.y)}`;

/** Arc along a circle of radius r centered at origin, from current point to `to`.
 *  sweep=1 follows increasing angle (clockwise on screen). */
export function arc(r: number, to: Pt, sweep: 0 | 1, largeArc: 0 | 1 = 0): string {
  return `A ${fmt(r)} ${fmt(r)} 0 ${largeArc} ${sweep} ${P(to)}`;
}

/** Full circle at origin as a closed path (two half-arcs). dir=1 clockwise. */
export function circlePath(r: number, cx = 0, cy = 0, dir: 0 | 1 = 1): string {
  const a = { x: cx + r, y: cy };
  const b = { x: cx - r, y: cy };
  return `M ${P(a)} A ${fmt(r)} ${fmt(r)} 0 1 ${dir} ${P(b)} A ${fmt(r)} ${fmt(r)} 0 1 ${dir} ${P(a)} Z`;
}

/** Annulus (ring band) between r0 and r1; requires fill-rule=evenodd. */
export function annulusPath(r0: number, r1: number): string {
  return `${circlePath(r1, 0, 0, 1)} ${circlePath(r0, 0, 0, 0)}`;
}

/** Pie slice of a disc: center → arc from a0 to a1 → back to center. */
export function pieSectorPath(r: number, a0: number, a1: number): string {
  const la: 0 | 1 = a1 - a0 > Math.PI ? 1 : 0;
  return `M 0 0 L ${P(pt(r, a0))} ${arc(r, pt(r, a1), 1, la)} Z`;
}

/** Annular sector cell between radii r0..r1 and angles a0..a1 (a1 > a0).
 *  `skew` shears the outer arc for pinwheel bands. */
export function sectorPath(r0: number, r1: number, a0: number, a1: number, skew = 0): string {
  const la: 0 | 1 = a1 - a0 > Math.PI ? 1 : 0;
  return [
    `M ${P(pt(r1, a0 + skew))}`,
    arc(r1, pt(r1, a1 + skew), 1, la),
    `L ${P(pt(r0, a1))}`,
    arc(r0, pt(r0, a0), 0, la),
    'Z',
  ].join(' ');
}

type Th = (r: number, d: number) => number;

const shear = (r0: number, r1: number, angle: number, skew: number): Th => {
  const span = r1 - r0 || 1;
  return (r, d) => angle + d + (skew * (r - r0)) / span;
};

/** Radial petal pointed at both ends (base at r0, tip at r1, centered on angle). */
export function pointedPetalPath(
  r0: number,
  r1: number,
  angle: number,
  halfw: number,
  skew = 0,
): string {
  const th = shear(r0, r1, angle, skew);
  const l = (t: number) => lerp(r0, r1, t);
  const base = pt(r0, th(r0, 0));
  const tip = pt(r1, th(r1, 0));
  const c1 = pt(l(0.25), th(l(0.25), -halfw));
  const c2 = pt(l(0.78), th(l(0.78), -halfw));
  const c3 = pt(l(0.78), th(l(0.78), halfw));
  const c4 = pt(l(0.25), th(l(0.25), halfw));
  return `M ${P(base)} C ${P(c1)} ${P(c2)} ${P(tip)} C ${P(c3)} ${P(c4)} ${P(base)} Z`;
}

/** Dome-topped petal sitting on the inner circle; closes with an arc along r0. */
export function roundedPetalPath(
  r0: number,
  r1: number,
  angle: number,
  halfw: number,
  skew = 0,
): string {
  const th = shear(r0, r1, angle, skew);
  const l = (t: number) => lerp(r0, r1, t);
  const a = pt(r0, th(r0, -halfw));
  const b = pt(r0, th(r0, halfw));
  const c1 = pt(l(0.9), th(l(0.9), -halfw));
  const c2 = pt(r1, th(r1, -halfw * 0.45));
  const apex = pt(r1, th(r1, 0));
  const c3 = pt(r1, th(r1, halfw * 0.45));
  const c4 = pt(l(0.9), th(l(0.9), halfw));
  return `M ${P(a)} C ${P(c1)} ${P(c2)} ${P(apex)} C ${P(c3)} ${P(c4)} ${P(b)} ${arc(r0, a, 0)} Z`;
}

/** Teardrop, round bulb near r0, tip at r1 (or flipped if tipOut=false). */
export function teardropPath(
  r0: number,
  r1: number,
  angle: number,
  halfw: number,
  tipOut = true,
  skew = 0,
): string {
  const th = shear(r0, r1, angle, skew);
  const rTip = tipOut ? r1 : r0;
  const rBase = tipOut ? r0 : r1;
  const tip = pt(rTip, th(rTip, 0));
  const bottom = pt(rBase, th(rBase, 0));
  const mid = lerp(rBase, rTip, 0.55);
  const near = lerp(rBase, rTip, 0.12);
  const c1 = pt(mid, th(mid, -halfw));
  const c2 = pt(near, th(near, -halfw * 1.15));
  const c3 = pt(near, th(near, halfw * 1.15));
  const c4 = pt(mid, th(mid, halfw));
  return `M ${P(tip)} C ${P(c1)} ${P(c2)} ${P(bottom)} C ${P(c3)} ${P(c4)} ${P(tip)} Z`;
}

/** Straight-edged diamond between r0 and r1. */
export function diamondPath(
  r0: number,
  r1: number,
  angle: number,
  halfw: number,
  skew = 0,
): string {
  const th = shear(r0, r1, angle, skew);
  const rm = (r0 + r1) / 2;
  return [
    `M ${P(pt(r0, th(r0, 0)))}`,
    `L ${P(pt(rm, th(rm, -halfw)))}`,
    `L ${P(pt(r1, th(r1, 0)))}`,
    `L ${P(pt(rm, th(rm, halfw)))}`,
    'Z',
  ].join(' ');
}

/** Triangle spike with arc base along r0, tip at r1. */
export function spikePath(r0: number, r1: number, angle: number, halfw: number, skew = 0): string {
  const th = shear(r0, r1, angle, skew);
  const a = pt(r0, th(r0, -halfw));
  const b = pt(r0, th(r0, halfw));
  return `M ${P(a)} L ${P(pt(r1, th(r1, 0)))} L ${P(b)} ${arc(r0, a, 0)} Z`;
}

/** Tangential almond (lens) lying along the ring direction. */
export function lensPath(r0: number, r1: number, angle: number, halfw: number, skew = 0): string {
  const th = shear(r0, r1, angle, skew);
  const rm = (r0 + r1) / 2;
  const a = pt(rm, th(rm, -halfw));
  const b = pt(rm, th(rm, halfw));
  const c1 = pt(r1, th(r1, -halfw * 0.35));
  const c2 = pt(r1, th(r1, halfw * 0.35));
  const c3 = pt(r0, th(r0, halfw * 0.35));
  const c4 = pt(r0, th(r0, -halfw * 0.35));
  return `M ${P(a)} C ${P(c1)} ${P(c2)} ${P(b)} C ${P(c3)} ${P(c4)} ${P(a)} Z`;
}

/** Arch cell: straight sides, dome top, arc base along r0 (arcade motif). */
export function archPath(r0: number, r1: number, angle: number, halfw: number, skew = 0): string {
  const th = shear(r0, r1, angle, skew);
  const springR = lerp(r0, r1, 0.45);
  const a = pt(r0, th(r0, -halfw));
  const b = pt(r0, th(r0, halfw));
  const sa = pt(springR, th(springR, -halfw));
  const sb = pt(springR, th(springR, halfw));
  const c1 = pt(r1, th(r1, -halfw * 0.9));
  const c2 = pt(r1, th(r1, -halfw * 0.3));
  const apex = pt(r1, th(r1, 0));
  const c3 = pt(r1, th(r1, halfw * 0.3));
  const c4 = pt(r1, th(r1, halfw * 0.9));
  return `M ${P(a)} L ${P(sa)} C ${P(c1)} ${P(c2)} ${P(apex)} C ${P(c3)} ${P(c4)} ${P(sb)} L ${P(b)} ${arc(r0, a, 0)} Z`;
}
