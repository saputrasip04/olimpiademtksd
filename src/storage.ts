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

export const getAttempts = (): LocalAttempt[] => {
  const list = lsGet<unknown>("attempts", []);
  return Array.isArray(list) ? (list as LocalAttempt[]) : [];
};
export const setAttempts = (list: LocalAttempt[]): boolean =>
  lsSet("attempts", list.slice(-100));

export const getWrong = (): Record<string, BuiltQuestion[]> => lsGet("wrong", {});
export const setWrong = (wrong: Record<string, BuiltQuestion[]>): boolean =>
  lsSet("wrong", wrong);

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
