/** Result of one admin API call. */
export type ApiResult = { ok: boolean; status: number; data: any }; // eslint-disable-line @typescript-eslint/no-explicit-any

/**
 * Stale-while-revalidate memory for admin GET calls.
 * A save calls `clear()`, which also starts a new generation: a read that began before the save is
 * still allowed to return to its caller, but it can never write its older answer back into the cache.
 */
export class ApiCache {
  private map = new Map<string, { at: number; res: ApiResult }>();
  private gen = 0;
  get(path: string) { return this.map.get(path); }
  has(path: string) { return this.map.has(path); }
  /** Call before starting a read; pass the result to `put`. */
  begin() { return this.gen; }
  /** Store a successful read, unless a save happened since `begin()`. Returns whether it was stored. */
  put(path: string, res: ApiResult, began: number, now = Date.now()) {
    if (!res.ok || began !== this.gen) return false;
    this.map.set(path, { at: now, res });
    return true;
  }
  /** True if no save happened since `begin()`. */
  current(began: number) { return began === this.gen; }
  clear() { this.gen++; this.map.clear(); }
}
