export interface Palette {
  id: string;
  name: string;
  bg: string;
  ink: string; // hairline stroke color in colored mode
  colors: string[];
}

export const PALETTES: Palette[] = [
  {
    id: 'peacock',
    name: 'Peacock',
    bg: '#0e2a3a',
    ink: '#081821',
    colors: ['#127a8c', '#2cc3c3', '#e8b93c', '#1b4965', '#f2ead3', '#5fa8a0'],
  },
  {
    id: 'terracotta',
    name: 'Terracotta',
    bg: '#f4e8d7',
    ink: '#4a2c1e',
    colors: ['#c1553b', '#e0a458', '#8a9b68', '#6e3b2a', '#f2d9b1', '#a86f4c'],
  },
  {
    id: 'ocean',
    name: 'Ocean',
    bg: '#0b2545',
    ink: '#071a33',
    colors: ['#13315c', '#2274a5', '#63b4d1', '#a9d6e5', '#eef4ed', '#3d9db3'],
  },
  {
    id: 'sunset',
    name: 'Sunset',
    bg: '#3d1c42',
    ink: '#2a1230',
    colors: ['#7b2d5e', '#e0637c', '#f4915e', '#f7c452', '#fdebd3', '#b8446b'],
  },
  {
    id: 'jewel',
    name: 'Jewel',
    bg: '#1c1832',
    ink: '#110e20',
    colors: ['#1f7a5c', '#a52a4d', '#2b4f9e', '#d9a441', '#f0ead6', '#6d3a8e'],
  },
  {
    id: 'pastel',
    name: 'Pastel',
    bg: '#fdf6f0',
    ink: '#8a7f8d',
    colors: ['#f2b8c6', '#bfe3d0', '#cfc4e8', '#f9e2a9', '#ffffff', '#a8d8e8'],
  },
];

export function getPalette(id: string): Palette {
  return PALETTES.find((p) => p.id === id) ?? PALETTES[0];
}

/** Mix a hex color toward black (t<0) or white (t>0), |t| in 0..1. */
export function shade(hex: string, t: number): string {
  const n = parseInt(hex.slice(1), 16);
  const target = t < 0 ? 0 : 255;
  const k = Math.abs(t);
  const mix = (v: number) => Math.round(v + (target - v) * k);
  const to = (v: number) => v.toString(16).padStart(2, '0');
  return `#${to(mix((n >> 16) & 255))}${to(mix((n >> 8) & 255))}${to(mix(n & 255))}`;
}
