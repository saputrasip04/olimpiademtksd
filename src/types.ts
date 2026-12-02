export type Rng = () => number;

export interface RawGeneratedQuestion {
  q: string;
  c: number;
  ex: string;
  unit?: string;
  pref?: number[];
  svg?: string;
}

export type GeneratorFn = (r: Rng) => RawGeneratedQuestion;

export interface BuiltQuestion {
  q: string;
  o: string[];
  a: number;
  ex: string;
  svg?: string;
  questionId?: string;
}

export interface StageMeta {
  stage: number;
  name: string;
  period: string;
  banks: number[];
}

export interface BankMeta {
  id: number; // 1..20
  index: number; // 0..19
  title: string;
  stage: number;
  topic: string;
  generator: string | null;
}

export interface CuratedQuestionInput {
  bank_id: number;
  set_no: number;
  no: number;
  prompt: string;
  options: Record<"A" | "B" | "C" | "D" | "E", string>;
  correct: "A" | "B" | "C" | "D" | "E";
  explanation: string;
  difficulty: 1 | 2 | 3;
  svg?: string;
}

export interface LocalAttempt {
  b: number;
  sh?: number;
  s: number;
  t: string;
  d: number;
}

export interface UserSettings {
  timer: boolean;
  theme: "auto" | "light" | "dark";
}

export interface AuthUser {
  id: string;
  email: string;
}

export interface ChildProfile {
  id: string;
  user_id: string;
  nickname: string;
  grade: number;
  created_at: string;
}

export interface BestScoreRow {
  bank_id: number;
  best_score: number;
  tries: number;
}

export interface PlanItemRecord {
  id: string;
  plan_id: string;
  bank_id: number;
  week_start: string;
  target_min: number;
  done_at: string | null;
}

export interface StudyPlanRecord {
  id: string;
  child_id: string;
  starts_on: string;
  ends_on: string;
  items: PlanItemRecord[];
}
