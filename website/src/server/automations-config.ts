// Settings for the automations. Pure and tiny, so the admin screen can use it without pulling in the email templates.
export const CAP = 20; // most emails one job sends in one run
export const JOBS = ["cart", "summary", "backup", "review"] as const;
export type JobKey = (typeof JOBS)[number];

export type AutoConfig = {
  cart: { on: boolean; afterHours: number; second: boolean; secondAfterHours: number; code: string };
  summary: { on: boolean; always: boolean };
  backup: { on: boolean };
  review: { on: boolean; afterDays: number };
};
export const DEFAULT_AUTO: AutoConfig = {
  cart: { on: false, afterHours: 24, second: false, secondAfterHours: 48, code: "" },
  summary: { on: false, always: false },
  backup: { on: false },
  review: { on: false, afterDays: 7 },
};
const num = (v: unknown, d: number, lo: number, hi: number) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const bool = (v: unknown) => v === true;
/** Reads whatever is saved and always returns a complete, in-range config (everything off if nothing is saved). */
export function parseAuto(raw: unknown): AutoConfig {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, Record<string, unknown> | undefined>, c = r.cart ?? {}, s = r.summary ?? {}, b = r.backup ?? {}, v = r.review ?? {};
  const code = typeof c.code === "string" ? c.code.trim().toUpperCase().slice(0, 24) : "";
  return {
    cart: { on: bool(c.on), afterHours: num(c.afterHours, 24, 1, 72), second: bool(c.second), secondAfterHours: num(c.secondAfterHours, 48, 24, 96), code: /^[A-Z0-9_-]{3,24}$/.test(code) ? code : "" },
    summary: { on: bool(s.on), always: bool(s.always) },
    backup: { on: bool(b.on) },
    review: { on: bool(v.on), afterDays: num(v.afterDays, 7, 3, 30) },
  };
}

