import type { Rng } from "../types.ts";

/**
 * Mulberry32 deterministic 32-bit PRNG.
 * Identical seed always generates identical sequence.
 */
export const R = (a: number): Rng => () => {
  a |= 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/**
 * Rumus seed baku proyek: (bi + 1) * 7919 + s + shift * 104729
 */
export const computeSeed = (bi: number, s: number, shift: number): number =>
  (bi + 1) * 7919 + s + shift * 104729;

export const ri = (r: Rng, a: number, b: number): number =>
  a + Math.floor(r() * (b - a + 1));

export const pk = <T>(r: Rng, arr: readonly T[]): T =>
  arr[Math.floor(r() * arr.length)];

export const T = (tpl: string, vars: Record<string, string | number>): string =>
  tpl.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));

export const fmt = (n: number): string => Number(n).toLocaleString("id-ID");

export const shuf = <T>(arr: readonly T[], r: Rng): T[] => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
