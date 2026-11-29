import { Mandala } from './composer';
import { pieSectorPath } from './geometry';
import { Cell } from './motifs';

interface CellGroup {
  label: string;
  cells: Cell[];
}

/** Stable grouping used by both the SVG serializer and the Figma layer-name map. */
export function groupCells(cells: Cell[]): CellGroup[] {
  const byRing = new Map<number, Cell[]>();
  for (const c of cells) {
    const list = byRing.get(c.ring) ?? [];
    list.push(c);
    byRing.set(c.ring, list);
  }
  const rings = Array.from(byRing.keys()).sort((a, b) => a - b);
  return rings.map((ring) => {
    const list = byRing.get(ring)!;
    return { label: list[0].motif === 'background' ? 'background' : `ring-${ring}`, cells: list };
  });
}

export function cellId(cell: Cell, indexInGroup: number): string {
  return `${cell.motif}-${String(indexInGroup).padStart(2, '0')}`;
}

/** "ring-3" → "Ring 3", "pointed-petal-07" → "Pointed Petal 07". */
export function prettyName(id: string): string {
  const rm = /^ring-(\d+)$/.exec(id);
  if (rm) return `Ring ${rm[1]}`;
  const m = /^([a-z-]+)-(\d+)$/.exec(id);
  if (m) {
    const words = m[1].split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1));
    return `${words.join(' ')} ${m[2]}`;
  }
  if (/^[a-z]+$/.test(id)) return id.charAt(0).toUpperCase() + id.slice(1);
  return id;
}

/** Map of "Ring 3/Pointed Petal 07" → generated fill hex, matching the layer
 *  names main.ts produces. Used to detect (and preserve) manual overrides. */
export function layerFills(mandala: Mandala): Map<string, string> {
  const map = new Map<string, string>();
  for (const group of groupCells(mandala.cells)) {
    group.cells.forEach((c, i) => {
      map.set(`${prettyName(group.label)}/${prettyName(cellId(c, i))}`, c.fill ?? '#ffffff');
    });
  }
  return map;
}

/** Serialize a composed mandala to an SVG string.
 *  Each cell is its own <path>, grouped per ring — Figma's createNodeFromSvg
 *  turns every path into an individually selectable VectorNode. */
export function toSVG(mandala: Mandala): string {
  const { params, palette } = mandala;
  const S = params.diameter / 2;
  const bw = params.style === 'bw';
  const glass = params.style === 'glass';
  const stroke = bw ? '#111111' : glass ? '#171310' : palette.ink;
  const strokeW = bw
    ? Math.max(0.5, params.strokeWidth)
    : glass
      ? Math.max(1.5, params.strokeWidth * 1.5)
      : params.strokeWidth * 0.75;

  // Crop the canvas to the used area for half/quarter mandalas
  const rnd = (n: number) => Math.round(n * 100) / 100;
  const pad = Math.max(4, params.strokeWidth * 2);
  let vbX = -S;
  let vbY = -S;
  let vbW = params.diameter;
  let vbH = params.diameter;
  if (params.arc === 'half') {
    vbH = rnd(S + pad);
  } else if (params.arc === 'quarter') {
    const half = rnd(S * Math.SQRT1_2 + pad);
    vbX = -half;
    vbW = half * 2;
    vbH = rnd(S + pad);
  }

  const groups: string[] = [];
  for (const group of groupCells(mandala.cells)) {
    const paths = group.cells
      .map((c, i) => {
        const attrs = [`id="${cellId(c, i)}"`, `d="${c.d}"`, `fill="${c.fill ?? '#ffffff'}"`];
        if (c.evenodd) attrs.push('fill-rule="evenodd"');
        if (strokeW > 0) {
          attrs.push(
            `stroke="${stroke}"`,
            `stroke-width="${strokeW}"`,
            'stroke-linejoin="round"',
            'stroke-linecap="round"',
          );
        }
        return `    <path ${attrs.join(' ')}/>`;
      })
      .join('\n');
    groups.push(`  <g id="${group.label}">\n${paths}\n  </g>`);
  }

  // Stained glass: one locked-in-Figma overlay group with a soft light and a
  // vignette; cells beneath stay individually recolorable.
  let effects = '';
  if (glass) {
    const gr = S * 0.99;
    // partial mandalas: shape the overlays as the same pie wedge so the
    // gradients don't haze outside the flat cut edges
    const a0 = params.arc === 'half' ? -Math.PI / 2 : -Math.PI / 4;
    const a1 = -a0;
    const shape = (id: string, grad: string): string =>
      params.arc === 'half' || params.arc === 'quarter'
        ? `    <path id="${id}" d="${pieSectorPath(gr, a0, a1)}" fill="url(#${grad})"/>`
        : `    <circle id="${id}" cx="0" cy="0" r="${gr}" fill="url(#${grad})"/>`;
    effects = [
      '  <defs>',
      '    <radialGradient id="glow-grad" cx="50%" cy="38%" r="65%">',
      '      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.28"/>',
      '      <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>',
      '    </radialGradient>',
      '    <radialGradient id="vignette-grad" cx="50%" cy="50%" r="72%">',
      '      <stop offset="62%" stop-color="#000000" stop-opacity="0"/>',
      '      <stop offset="100%" stop-color="#000000" stop-opacity="0.45"/>',
      '    </radialGradient>',
      '  </defs>',
      '  <g id="effects">',
      shape('glow', 'glow-grad'),
      shape('vignette', 'vignette-grad'),
      '  </g>',
    ].join('\n');
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${vbW}" height="${vbH}" viewBox="${vbX} ${vbY} ${vbW} ${vbH}">`,
    groups.join('\n'),
    effects,
    '</svg>',
  ].join('\n');
}
