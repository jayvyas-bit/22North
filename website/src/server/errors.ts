import "server-only";

// Sends errors to Sentry over its plain HTTP API, so no SDK is needed and it works on Vercel and Cloudflare alike.
// Set SENTRY_DSN (from Sentry > Project settings > Client Keys). With it unset this does nothing.
export async function report(err: unknown, ctx: { where: string; extra?: Record<string, unknown> }) {
  const dsn = process.env.SENTRY_DSN; if (!dsn) return;
  try {
    const u = new URL(dsn), project = u.pathname.replace(/\//g, "");
    const e = err instanceof Error ? err : new Error(String(err));
    const event = {
      event_id: crypto.randomUUID().replace(/-/g, ""), timestamp: Date.now() / 1000, platform: "javascript", level: "error",
      environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV, release: process.env.VERCEL_GIT_COMMIT_SHA,
      exception: { values: [{ type: e.name, value: e.message.slice(0, 500), stacktrace: { frames: (e.stack ?? "").split("\n").slice(1, 25).reverse().map((l) => ({ filename: l.trim() })) } }] },
      tags: { where: ctx.where }, extra: ctx.extra,
    };
    const body = `${JSON.stringify({ event_id: event.event_id, sent_at: new Date().toISOString() })}\n${JSON.stringify({ type: "event" })}\n${JSON.stringify(event)}`;
    await fetch(`${u.protocol}//${u.host}/api/${project}/envelope/`, { method: "POST", headers: { "content-type": "application/x-sentry-envelope", "x-sentry-auth": `Sentry sentry_version=7, sentry_key=${u.username}, sentry_client=22n/1` }, body });
  } catch { /* reporting must never break a request */ }
}
