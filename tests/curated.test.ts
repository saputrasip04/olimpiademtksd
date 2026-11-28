import { describe, expect, it } from "vitest";
import curatedData from "../src/data/curated-questions.json";
import type { CuratedQuestionInput } from "../src/types.ts";

describe("Validasi Soal Kurasi Manual JSON", () => {
  const items = curatedData as CuratedQuestionInput[];

  it("setiap soal kurasi memiliki format valid, 5 opsi unik, dan pembahasan", () => {
    expect(items.length).toBeGreaterThan(0);
    const seenKeys = new Set<string>();

    for (const item of items) {
      expect(item.bank_id).toBeGreaterThanOrEqual(1);
      expect(item.bank_id).toBeLessThanOrEqual(20);
      expect(item.set_no).toBeGreaterThanOrEqual(1);
      expect(item.no).toBeGreaterThanOrEqual(1);
      expect(item.no).toBeLessThanOrEqual(25);

      const key = `${item.bank_id}:${item.set_no}:${item.no}`;
      expect(seenKeys.has(key)).toBe(false);
      seenKeys.add(key);

      expect(["A", "B", "C", "D", "E"]).toContain(item.correct);
      const opts = [item.options.A, item.options.B, item.options.C, item.options.D, item.options.E];
      expect(opts.every(o => typeof o === "string" && o.trim().length > 0)).toBe(true);
      expect(new Set(opts).size).toBe(5);
      expect(item.explanation.trim().length).toBeGreaterThan(10);
    }
  });
});
