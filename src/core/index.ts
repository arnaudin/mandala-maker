import { Mandala, MandalaParams, clampParams, compose, DEFAULT_PARAMS, defaultRingSeed } from './composer';
import { layerFills, prettyName, toSVG } from './svg';

export { DEFAULT_PARAMS, clampParams, compose, defaultRingSeed, prettyName };
export type { Mandala, MandalaParams };
export type { Cell } from './motifs';
export { PALETTES, getPalette } from './palettes';
export type { Palette } from './palettes';

export interface GenerateResult {
  svg: string;
  cellCount: number;
  mandala: Mandala;
}

/** Main entry point: params → deterministic SVG mandala. */
export function generate(params: MandalaParams): GenerateResult {
  const mandala = compose(params);
  return { svg: toSVG(mandala), cellCount: mandala.cells.length, mandala };
}

/** "Ring 3/Pointed Petal 07" → generated fill hex, for override detection. */
export function layerFillMap(params: MandalaParams): Map<string, string> {
  return layerFills(compose(params));
}
