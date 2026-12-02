import type { BuiltQuestion, LocalAttempt, UserSettings } from "./types.ts";

export function lsGet<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function lsSet(key: string, val: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(val));
    return true;
  } catch {
    return false;
  }
}

export function lsRemove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Abaikan jika penyimpanan diblokir
  }
}

export const defaultSettings = (): UserSettings => ({ timer: false, theme: "auto" });

export const getProg = (): Record<string, number> => lsGet("prog", {});
export const setProg = (prog: Record<string, number>): boolean => lsSet("prog", prog);

export function getBankScore(prog: Record<string, number>, bi: number, sh: number): number | undefined {
  const k = `${bi}:${sh}`;
  if (typeof prog[k] === "number") return prog[k];
  if (sh === 0 && typeof prog[String(bi)] === "number") return prog[String(bi)];
  return undefined;
}

export function saveBankScore(bi: number, sh: number, score: number): Record<string, number> {
  const prog = getProg();
  const k = `${bi}:${sh}`;
  prog[k] = Math.max(prog[k] || 0, score);
  let maxTopic = prog[String(bi)] || 0;
  for (let s = 0; s < 5; s++) {
    const v = getBankScore(prog, bi, s);
    if (typeof v === "number") maxTopic = Math.max(maxTopic, v);
  }
  prog[String(bi)] = maxTopic;
  setProg(prog);
  return prog;
}

export const getAttempts = (): LocalAttempt[] => {
  const list = lsGet<unknown>("attempts", []);
  return Array.isArray(list) ? (list as LocalAttempt[]) : [];
};
export const setAttempts = (list: LocalAttempt[]): boolean =>
  lsSet("attempts", list.slice(-100));

export const getWrong = (): Record<string, BuiltQuestion[]> => lsGet("wrong", {});
export const setWrong = (wrong: Record<string, BuiltQuestion[]>): boolean =>
  lsSet("wrong", wrong);

export function getBankWrong(wrong: Record<string, BuiltQuestion[]>, bi: number, sh: number): BuiltQuestion[] {
  const k = `${bi}:${sh}`;
  if (Array.isArray(wrong[k])) return wrong[k];
  if (sh === 0 && Array.isArray(wrong[String(bi)])) return wrong[String(bi)];
  return [];
}

export function saveBankWrong(bi: number, sh: number, items: BuiltQuestion[]): void {
  const wrong = getWrong();
  const k = `${bi}:${sh}`;
  if (items.length > 0) wrong[k] = items;
  else {
    delete wrong[k];
    if (sh === 0) delete wrong[String(bi)];
  }
  setWrong(wrong);
}

export const getSettings = (): UserSettings => lsGet("settings", defaultSettings());
export const setSettings = (st: UserSettings): boolean => lsSet("settings", st);

export const getActiveChildId = (): string | null => lsGet<string | null>("activeChildId", null);
export const setActiveChildId = (id: string | null): void => {
  if (id) lsSet("activeChildId", id);
  else lsRemove("activeChildId");
};

export const esc = (s: unknown): string =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
