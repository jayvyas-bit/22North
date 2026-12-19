import { signedInEmail, starLots, starHistory } from "../../../../server/stars";

export const dynamic = "force-dynamic";
const H = { "cache-control": "no-store" };

// The signed-in customer's live North Rituals: total, and when each batch expires.
export async function GET(req: Request) {
  const email = await signedInEmail(req);
  if (!email) return Response.json({ error: "unauthorized" }, { status: 401, headers: H });
  const [lots, history] = await Promise.all([starLots(email), starHistory(email)]);
  return Response.json({ balancePaise: lots.reduce((n, l) => n + l.remainingPaise, 0), lots, history }, { headers: H });
}
