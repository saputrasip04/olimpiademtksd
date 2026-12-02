import type { AuthUser, ChildProfile, CuratedQuestionInput, StudyPlanRecord } from "./types.ts";

async function reqJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
    ...init
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `HTTP ${res.status}`);
  }
  return data as T;
}

export const api = {
  health: () => reqJson<{ ok: boolean }>("/api/health"),
  me: () => reqJson<{ user: AuthUser }>("/api/auth/me"),
  register: (email: string, password: string) =>
    reqJson<{ user: AuthUser; token: string }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password })
    }),
  login: (email: string, password: string) =>
    reqJson<{ user: AuthUser; token: string }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password })
    }),
  logout: () => reqJson<{ ok: boolean }>("/api/auth/logout", { method: "POST" }),

  getChildren: () => reqJson<{ children: ChildProfile[] }>("/api/children"),
  createChild: (nickname: string, grade: number) =>
    reqJson<{ child: ChildProfile }>("/api/children", {
      method: "POST",
      body: JSON.stringify({ nickname, grade })
    }),
  deleteChild: (id: string) =>
    reqJson<{ ok: boolean }>(`/api/children/${encodeURIComponent(id)}`, { method: "DELETE" }),
  clearChildData: (id: string) =>
    reqJson<{ ok: boolean }>(`/api/children/${encodeURIComponent(id)}/data`, { method: "DELETE" }),

  getBanks: (childId?: string | null) =>
    reqJson<{
      banks: Array<{
        id: number;
        title: string;
        stage: number;
        topic: string;
        curated_count: number;
        best_score: number | null;
        tries: number;
        best_by_shift?: Record<string, number>;
      }>;
    }>(childId ? `/api/banks?child_id=${encodeURIComponent(childId)}` : "/api/banks"),

  getCurated: (bankId: number) =>
    reqJson<{ questions: CuratedQuestionInput[] }>(`/api/banks/${bankId}/curated`),

  startAttempt: (payload: {
    child_id: string;
    bank_id: number;
    seed_shift: number;
    mode: "normal" | "retry" | "timed";
    total_questions: number;
  }) =>
    reqJson<{ attempt_id: string }>("/api/attempts", {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  finishAttempt: (
    attemptId: string,
    payload: {
      answers: Array<{
        no: number;
        question_id?: string | null;
        prompt: string;
        options: Record<string, string>;
        correct: string;
        chosen: string | null;
        explanation: string;
      }>;
      finished_at: string;
      duration_s: number;
    }
  ) =>
    reqJson<{ ok: boolean; score: number }>(`/api/attempts/${encodeURIComponent(attemptId)}`, {
      method: "PUT",
      body: JSON.stringify(payload)
    }),

  importLocal: (childId: string, prog: Record<string, number>) =>
    reqJson<{ ok: boolean; imported: number }>(
      `/api/children/${encodeURIComponent(childId)}/import-local`,
      { method: "POST", body: JSON.stringify({ prog }) }
    ),

  getProgress: (childId: string) =>
    reqJson<{
      child: ChildProfile;
      best_scores: Array<{ bank_id: number; best_score: number; tries: number; title: string; stage: number }>;
      attempts: Array<{ id: string; bank_id: number; title: string; mode: string; score: number; total_questions: number; started_at: string; duration_s: number | null }>;
    }>(`/api/children/${encodeURIComponent(childId)}/progress`),

  getPlan: (childId: string) =>
    reqJson<{ plan: StudyPlanRecord | null }>(`/api/children/${encodeURIComponent(childId)}/plan`),

  savePlan: (
    childId: string,
    payload:
      | { toggle_item_id: string }
      | { starts_on: string; ends_on: string; items: Array<{ bank_id: number; week_start: string; target_min: number }> }
  ) =>
    reqJson<{ ok: boolean }>(`/api/children/${encodeURIComponent(childId)}/plan`, {
      method: "PUT",
      body: JSON.stringify(payload)
    }),

  exportChild: (childId: string) =>
    reqJson<Record<string, unknown>>(`/api/children/${encodeURIComponent(childId)}/export`)
};
