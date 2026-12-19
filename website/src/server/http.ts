// Outbound calls to Razorpay, Delhivery and friends: always with a time limit, and a failure that says which kind it was.
// "definite" = the provider answered and said no (safe to treat as not done). "unknown" = no answer (timeout or network): it may have worked.
export class ExternalError extends Error {
  constructor(message: string, readonly kind: "definite" | "unknown") { super(message); this.name = "ExternalError"; }
}
export const isUnknown = (e: unknown) => e instanceof ExternalError && e.kind === "unknown";

export async function fetchT(url: string, init: RequestInit = {}, ms = 15_000, who = "The service"): Promise<Response> {
  try { return await fetch(url, { ...init, signal: AbortSignal.timeout(ms) }); }
  catch (e) {
    const timeout = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
    throw new ExternalError(timeout ? `${who} did not answer in ${Math.round(ms / 1000)} seconds.` : `Could not reach ${who}.`, "unknown");
  }
}
