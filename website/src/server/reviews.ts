import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { supabase, supabaseConfigured } from "./supabase";

export type Review = { id: number; name: string; rating: number; body: string; createdAt: string; photos: string[] };
/** Review photos are only ever our own uploads: this is the one place they may point to. */
export const photoPrefix = () => `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/product-images/reviews/`;
const secret = () => process.env.REVIEW_SECRET || process.env.CRON_SECRET || "";
export const reviewToken = (orderId: string) => createHmac("sha256", secret()).update("review:" + orderId).digest("hex").slice(0, 32);
export function reviewTokenValid(orderId: string, token: string) {
  if (!secret() || token.length !== 32) return false;
  const a = Buffer.from(reviewToken(orderId)), b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}
export const reviewUrl = (site: string, orderId: string) => secret() ? `${site}/review?o=${encodeURIComponent(orderId)}&t=${reviewToken(orderId)}` : null;

export async function approved(slug: string): Promise<{ reviews: Review[]; count: number; average: number }> {
  if (!supabaseConfigured()) return { reviews: [], count: 0, average: 0 };
  const q = (cols: string) => supabase().from("reviews").select(cols).eq("product_slug", slug).eq("status", "approved").order("created_at", { ascending: false }).limit(50);
  const first = await q("id,name,rating,body,created_at,photos");
  const { data } = first.error ? await q("id,name,rating,body,created_at") : first; // before migration 0032 the column does not exist
  const rows = (data ?? []) as unknown as { id: number; name: string; rating: number; body: string; created_at: string; photos?: string[] }[];
  const reviews = rows.map((r) => ({ id: r.id, name: r.name, rating: r.rating, body: r.body, createdAt: r.created_at, photos: r.photos ?? [] }));
  const count = reviews.length;
  return { reviews, count, average: count ? Math.round((reviews.reduce((n, r) => n + r.rating, 0) / count) * 10) / 10 : 0 };
}
export async function reviewedSlugs(orderId: string): Promise<string[]> {
  if (!supabaseConfigured()) return [];
  const { data } = await supabase().from("reviews").select("product_slug").eq("order_id", orderId);
  return (data ?? []).map((r) => r.product_slug);
}
export async function addReview(r: { slug: string; orderId: string; name: string; rating: number; body: string; photos?: string[] }): Promise<"ok" | "exists" | "failed"> {
  if (!supabaseConfigured()) return "failed";
  const { error } = await supabase().from("reviews").insert({ product_slug: r.slug, order_id: r.orderId, name: r.name, rating: r.rating, body: r.body, ...(r.photos?.length ? { photos: r.photos } : {}) });
  return !error ? "ok" : error.code === "23505" ? "exists" : "failed";
}
