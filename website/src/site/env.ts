// NEXT_PUBLIC_* are inlined by Next at build time; the guard keeps the canvas host (no `process`) from crashing.
const has = typeof process !== "undefined";
export const ENV = {
  INSTAGRAM: has ? process.env.NEXT_PUBLIC_INSTAGRAM_URL : undefined,
  YOUTUBE: has ? process.env.NEXT_PUBLIC_YOUTUBE_URL : undefined,
  ADDRESS: has ? process.env.NEXT_PUBLIC_STUDIO_ADDRESS : undefined,
  PHONE: has ? process.env.NEXT_PUBLIC_PHONE : undefined,
  WHATSAPP: has ? process.env.NEXT_PUBLIC_WHATSAPP : undefined, // number that answers on WhatsApp; falls back to the support phone
  SUPABASE_URL: has ? process.env.NEXT_PUBLIC_SUPABASE_URL : undefined,
  SUPABASE_KEY: has ? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY : undefined,
};
