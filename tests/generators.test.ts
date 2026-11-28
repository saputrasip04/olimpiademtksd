import { describe, expect, it } from "vitest";
import curatedData from "../src/data/curated-questions.json";
import { build, G, ST, TT } from "../src/engine/generators.ts";
import { R } from "../src/engine/rng.ts";
import type { CuratedQuestionInput } from "../src/types.ts";

describe("Generator Soal Olimpiade Matematika (20 bank × 50 shift)", () => {
  it("memiliki tepat 20 bank dan 4 tahap", () => {
    expect(G).toHaveLength(20);
    expect(TT).toHaveLength(20);
    expect(ST).toHaveLength(4);
    expect(ST.flatMap(s => s.banks)).toHaveLength(20);
  });

  it("menghasilkan 25 soal unik dan 5 pilihan unik tanpa nilai negatif atau invalid pada 20 bank × 50 shift", () => {
    for (let b = 0; b < 20; b++) {
      for (let shift = 0; shift < 50; shift++) {
        const qs = build(b, shift);
        expect(qs, `Bank ${b + 1} shift ${shift}`).toHaveLength(25);
        expect(new Set(qs.map(q => q.q)).size).toBe(25);

        for (const q of qs) {
          expect(q.o).toHaveLength(5);
          expect(new Set(q.o).size).toBe(5);
          expect(q.a).toBeGreaterThanOrEqual(0);
          expect(q.a).toBeLessThan(5);
          expect(q.ex.length).toBeGreaterThan(8);
          expect(`${q.q}|${q.o.join("|")}|${q.ex}`).not.toMatch(/undefined|NaN|null|-\d/);
          if (q.svg) {
            expect(q.svg).toContain("<svg");
            expect(q.svg).toContain("</svg>");
          }
        }
      }
    }
  });

  it("bersifat deterministik untuk seed yang sama dan berbeda antar shift", () => {
    for (let b = 0; b < 20; b++) {
      const a = build(b, 0);
      const a2 = build(b, 0);
      const bSet = build(b, 1);
      expect(a).toEqual(a2);
      expect(a.map(x => x.q)).not.toEqual(bSet.map(x => x.q));
    }
  });

  it("memverifikasi kebenaran aritmetika secara independen pada persamaan langsung", () => {
    for (let s = 0; s < 500; s++) {
      // Bank 1: a + b = ... atau a + ... = tot atau a + b + d = ...
      const g0 = G[0](R(7919 + s));
      const mAdd2 = g0.q.match(/^(\d+) \+ (\d+) = \.\.\.$/);
      if (mAdd2) expect(Number(mAdd2[1]) + Number(mAdd2[2])).toBe(g0.c);

      const mAdd3 = g0.q.match(/^(\d+) \+ (\d+) \+ (\d+) = \.\.\.$/);
      if (mAdd3) expect(Number(mAdd3[1]) + Number(mAdd3[2]) + Number(mAdd3[3])).toBe(g0.c);

      const mMiss = g0.q.match(/^(\d+) \+ \.\.\. = (\d+)$/);
      if (mMiss) expect(Number(mMiss[1]) + g0.c).toBe(Number(mMiss[2]));

      // Bank 5: perkalian dasar a × b = ...
      const g4 = G[4](R(5 * 7919 + s));
      const mMul = g4.q.match(/^(\d+) × (\d+) = \.\.\.$/);
      if (mMul) expect(Number(mMul[1]) * Number(mMul[2])).toBe(g4.c);

      // Bank 6: pembagian dasar n ÷ d = ...
      const g5 = G[5](R(6 * 7919 + s));
      const mDiv = g5.q.match(/^(\d+) ÷ (\d+) = \.\.\.$/);
      if (mDiv) expect(Number(mDiv[1]) / Number(mDiv[2])).toBe(g5.c);
    }
  });

  it("menyisipkan soal kurasi manual tanpa duplikasi dan tetap tepat 25 soal", () => {
    const bank7Curated = (curatedData as CuratedQuestionInput[]).filter(x => x.bank_id === 7);
    const qs = build(6, 0, bank7Curated);
    expect(qs).toHaveLength(25);
    expect(qs[0].q).toBe(bank7Curated[0].prompt);
    expect(new Set(qs.map(q => q.q)).size).toBe(25);
  });
});
