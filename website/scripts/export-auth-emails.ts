// Writes the branded sign-in emails to supabase/templates/*.html so they can be pasted into
// Supabase → Authentication → Emails (or wired up in supabase/config.toml). Photos load from SITE_URL, so use the live domain.
// Run: SITE_URL=https://22north.in npm run emails:export
import { mkdirSync, writeFileSync } from "node:fs";
import { authTemplates } from "../src/server/email-templates";

const url = (process.env.SITE_URL || "https://22north.in").replace(/\/$/, "");
mkdirSync("supabase/templates", { recursive: true });
for (const [name, t] of Object.entries(authTemplates)) {
  writeFileSync(`supabase/templates/${name}.html`, t.build({ url, business: "22° North" }));
  console.log(`supabase/templates/${name}.html   subject: ${t.subject}`);
}
