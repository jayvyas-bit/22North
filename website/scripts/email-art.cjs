// Renders the email wordmark and headlines in Redmarsh as PNGs. Gmail, Outlook and Yahoo ignore web fonts,
// so the brand type has to travel as an image. Run after changing a headline in email-templates.ts:
//   PW=/path/to/playwright-core node scripts/email-art.cjs
// Needs Chrome installed. Writes public/email/*.png and src/server/email-art.json (sizes in CSS px).
const fs = require("fs"), path = require("path");
const { chromium } = require(process.env.PW || "playwright-core");
const root = path.join(__dirname, "..");
const TITLES = ["A new order to pack.", "Confirm your new email.", "It has reached you.", "Reset your password.", "Thank you. Your order is in.", "Welcome to 22° North.", "You are invited.", "Your bag is still here.", "Your order has been cancelled.", "Your order is out the door.", "Your refund has been sent.", "Your sign-in link.", "Welcome."];
const INK = "#241C17", CARD = "#FFFDF7", BG = "#F9F4E8";
const font = fs.readFileSync(path.join(root, "public/assets/redmarsh.otf")).toString("base64");
const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  const page = await (await b.newContext({ deviceScaleFactor: 3 })).newPage();
  const shoot = async (html, out) => {
    await page.setContent(`<style>@font-face{font-family:R;src:url(data:font/otf;base64,${font})}body{margin:0;background:transparent}#a{display:inline-block;font-family:R,Georgia,serif;white-space:nowrap}</style>${html}`);
    await page.evaluate(() => document.fonts.ready);
    const el = page.locator("#a"); const box = await el.boundingBox();
    await el.screenshot({ path: path.join(root, "public/email", out), omitBackground: true });
    return { file: out, w: Math.ceil(box.width), h: Math.ceil(box.height) };
  };
  const art = { wordmark: await shoot(`<div id="a" style="color:${BG};font-size:26px;letter-spacing:.32em;text-transform:uppercase;padding:0 0 0 .32em;line-height:34px">22° North</div>`, "wordmark.png"), titles: {} };
  for (const t of TITLES) art.titles[t] = await shoot(`<div id="a" style="background:${CARD};color:${INK};font-size:36px;line-height:44px;padding:0">${t.replace(/&/g, "&amp;")}</div>`, `title-${slug(t)}.png`);
  fs.writeFileSync(path.join(root, "src/server/email-art.json"), JSON.stringify(art, null, 1) + "\n");
  await b.close(); console.log("done", Object.keys(art.titles).length + 1, "images");
})();
