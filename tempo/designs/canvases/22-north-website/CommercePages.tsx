import { useState, type ReactNode } from "react";
import Navbar from "./Navbar";
import Footer from "./Storyboard1";
import CartDrawer, { type CartLine } from "./CartDrawer";
import "./content-pages.css";
import "./checkout.css";
import incenseLit from "./assets/incense-lit.jpg";
import terracotta from "./assets/terracotta.jpg";
import candle from "./assets/candle-22n.png";
import potter from "./assets/potter.jpg";

// Static boards of checkout, cart, about, admin and the sold-out state. Copies of the live pages with data stubbed.
const light = { "--navy": "#241C17", "--bg": "#F9F4E8" } as React.CSSProperties;
const dark = { "--navy": "#F3EDD9", "--bg": "#1F1713" } as React.CSSProperties;
const fLight = { "--cream": "#F9F4E8", "--navy": "#241C17", "--ember": "#E0A010" } as React.CSSProperties;
const fDark = { "--cream": "#1F1713", "--navy": "#F3EDD9", "--ember": "#FCB414" } as React.CSSProperties;
const fcss = `.fm .nf-art path[fill="#ffffff"] { fill: var(--cream); } .fm linearGradient stop, .fm radialGradient stop { stop-color: #f5b020; }`;
const navDark = { "--navy": "#F3EDD9", "--bg": "#1F1713", "--on": "#1F1713", "--pill": "#40332B", "--page": "#150F0C" } as React.CSSProperties;
const src = (i: string | { src: string }) => (typeof i === "string" ? i : i.src);

const Chrome = ({ width, night, children, count = 0 }: { width: number; night?: boolean; children: ReactNode; count?: number }) => (
  <div className={`cx${night ? " cx-night" : ""}`} style={{ ...(night ? dark : light), width }}>
    <Navbar style={{ ...(night ? navDark : {}), width }} cartCount={count} />
    <div className="cx-body">{children}</div>
    <div className="fm" style={{ width }}><style>{fcss}</style><Footer style={{ ...(night ? fDark : fLight), width }} /></div>
  </div>
);
const Btn = ({ children, ghost }: { children: ReactNode; ghost?: boolean }) => <a href="#" className={`cx-btn${ghost ? " ghost" : ""}`}>{children}</a>;
const mk = (Body: () => React.ReactElement, width: number, night = false, count = 0) => () => <Chrome width={width} night={night} count={count}><Body /></Chrome>;

/* ---------- Checkout ---------- */
const inr = (n: number) => "₹" + n.toLocaleString("en-IN");
const ITEMS = [{ n: "Stone Candle", o: "The White Hour · 150 g", q: 1, p: 950 }, { n: "Morning Sandal", o: "Incense · 20 sticks", q: 2, p: 450 }];
const F = ({ label, v = "", bad }: { label: string; v?: string; bad?: string }) => (
  <div className={`co-f${bad ? " bad" : ""}`}><label>{label}</label><input defaultValue={v} />{bad && <small>{bad}</small>}</div>
);
const CheckoutForm = ({ width, cod = false, fail, errors = false }: { width: number; cod?: boolean; fail?: string; errors?: boolean }) => {
  const sub = ITEMS.reduce((s, i) => s + i.p * i.q, 0), ship = sub >= 599 ? 0 : 49, fee = cod ? 40 : 0, total = sub + ship + fee;
  return (
    <main className="co" style={{ width, minHeight: 0, ...light }}>
      <header className="co-top"><a href="#" className="co-logo">22° North</a><a href="#" className="co-back">Back to shop</a></header>
      <form className="co-grid" style={width < 900 ? { gridTemplateColumns: "1fr", gap: 32 } : { gridTemplateColumns: "minmax(0, 1fr) 400px", gap: 64 }} onSubmit={(e) => e.preventDefault()}>
        <div className="co-main">
          <h1>Checkout</h1>
          <p className="co-guest">No account needed. We only use your details to deliver this order.</p>
          <fieldset><legend>Contact</legend>
            <F label="Email" v={errors ? "asha@" : "asha@example.com"} bad={errors ? "Enter a valid email" : undefined} />
            <F label="Mobile number" v={errors ? "" : "9876543210"} bad={errors ? "Enter a 10 digit mobile number" : undefined} />
          </fieldset>
          <fieldset><legend>Delivery address</legend>
            <F label="Full name" v="Asha Mehta" /><F label="Address" v="12 Riverside Apartments, Ashram Road" /><F label="Apartment, landmark (optional)" />
            <div className="co-row" style={width < 900 ? { gridTemplateColumns: "1fr", gap: 0 } : { gridTemplateColumns: "1fr 2fr", gap: 12 }}><F label="Pincode" v="380009" /><F label="City" v="Ahmedabad" /></div>
            <div className="co-f"><label>State</label><select defaultValue="Gujarat"><option>Gujarat</option></select></div>
            <p className="co-note">We deliver across India.</p>
          </fieldset>
          <fieldset><legend>Payment</legend>
            <label className={`co-pay${cod ? "" : " on"}`}><input type="radio" readOnly checked={!cod} /><span><b>UPI, cards, netbanking</b><small>You pay on a secure page from our payment provider.</small></span></label>
            <label className={`co-pay${cod ? " on" : ""}`}><input type="radio" readOnly checked={cod} /><span><b>Cash on delivery</b><small>₹40 extra, paid to the courier.</small></span></label>
          </fieldset>
          {fail && <p className="co-fail" role="alert">{fail}</p>}
        </div>
        <aside className="co-sum" style={width < 900 ? { position: "static", order: -1 } : { position: "sticky", top: 24, order: 0 }}>
          <h2>Your order</h2>
          <ul>{ITEMS.map((i) => <li key={i.n}><span className="co-it"><b>{i.n}</b><small>{i.o} · Qty {i.q}</small></span><span>{inr(i.p * i.q)}</span></li>)}</ul>
          <dl>
            <div><dt>Subtotal</dt><dd>{inr(sub)}</dd></div><div><dt>Shipping</dt><dd>{ship ? inr(ship) : "Free"}</dd></div>
            {fee > 0 && <div><dt>Cash on delivery</dt><dd>{inr(fee)}</dd></div>}
            <div className="co-total"><dt>Total</dt><dd>{inr(total)}</dd></div>
          </dl>
          <button type="button">{cod ? `Place order · ${inr(total)}` : `Pay ${inr(total)}`}</button>
          <p className="co-note">Prices include taxes. Ships in 2 to 3 days.</p>
        </aside>
      </form>
    </main>
  );
};
export const CheckoutLight = () => <CheckoutForm width={1440} />;
export const CheckoutMobile = () => <CheckoutForm width={390} />;
export const CheckoutCod = () => <CheckoutForm width={1440} cod />;
export const CheckoutErrors = () => <CheckoutForm width={1440} errors />;
export const CheckoutFailed = () => <CheckoutForm width={1440} fail="The payment page could not be opened. Nothing was charged. Please try again." />;
export const CheckoutEmpty = () => (
  <main className="co" style={{ width: 1440, minHeight: 520, ...light }}>
    <header className="co-top"><a href="#" className="co-logo">22° North</a><a href="#" className="co-back">Back to shop</a></header>
    <section className="co-empty"><h1>Your cart is empty</h1><p>Add something from the shop and come back.</p><a href="#">Continue shopping</a></section>
  </main>
);

/* ---------- Cart drawer ---------- */
const LINES: CartLine[] = [
  { key: "p1-0-0", name: "Stone Candle", type: "Candle", option: "The White Hour · 150 g", price: 950, qty: 1, img: src(candle), contain: true },
  { key: "p2-0-0", name: "Morning Sandal", type: "Incense", option: "20 sticks", price: 450, qty: 2, img: src(incenseLit) },
];
const DrawerBoard = ({ lines, width = 1440 }: { lines: CartLine[]; width?: number }) => {
  const [ls, setLs] = useState(lines);
  return (
    <div className="cx" style={{ ...light, width, height: 820, position: "relative", overflow: "hidden" }}>
      <Navbar style={{ width }} cartCount={ls.reduce((n, l) => n + l.qty, 0)} />
      <CartDrawer embedded open lines={ls} freeAt={599} onClose={() => {}} onQty={(k, q) => setLs((a) => a.map((l) => (l.key === k ? { ...l, qty: Math.max(1, q) } : l)))} onRemove={(k) => setLs((a) => a.filter((l) => l.key !== k))} />
    </div>
  );
};
export const CartOpen = () => <DrawerBoard lines={LINES} />;
export const CartEmpty = () => <DrawerBoard lines={[]} />;
export const CartMobile = () => <DrawerBoard lines={LINES} width={390} />;

/* ---------- About ---------- */
const STEPS: [string, string][] = [["We blend", "Every blend starts with ingredients we can name: dried flowers, ground woods, warmed resins."], ["We roll", "Each stick is rolled on its bamboo core by hand, the way it has been done in India for generations."], ["We cure", "Sticks and cones dry slowly in open air before they are packed. A slow cure is why they burn evenly."]];
const CRAFT: [string, string][] = [["Incense", "Burned in India for thousands of years, from the Vedic texts to temples and homes today."], ["Block printing", "Our boxes borrow from the old block-printing traditions of Gujarat and Rajasthan."], ["Terracotta", "Hand-thrown clay, the oldest holder there is, fired and finished by potters."]];
const VALUES: [string, string][] = [["Real ingredients", "Plants, woods, resins and essential oils. We tell you what is in every box."], ["Made by hand", "Rolled, poured and packed by people, in small batches."], ["Made to keep", "Holders and dishes you will keep long after the last stick has burned."], ["Light on the earth", "Paper packaging and materials chosen to leave little behind."]];
const AboutBody = () => (<>
  <h1>Made slowly,<br />lit gently.</h1>
  <p className="cx-lede">Incense, dhoop, candles and home decor, made by hand in Ahmedabad.</p>
  <div className="cx-cols" style={{ marginBottom: 56 }}>
    <div><h2>A line of latitude, and the sun above it.</h2><p className="cx-lede" style={{ margin: 0 }}>22° North crosses western India, a little south of the Tropic of Cancer. Twice a year the midday sun stands almost directly overhead.</p></div>
    <img src={src(potter)} alt="" style={{ width: "100%", borderRadius: 6, aspectRatio: "4/3", objectFit: "cover" }} />
  </div>
  <h2>How it is made</h2>
  <div className="cx-steps" style={{ marginBottom: 48 }}>{STEPS.map(([t, d]) => <div className="cx-step" key={t}><div><h2 style={{ fontSize: 28 }}>{t}</h2><p>{d}</p></div></div>)}</div>
  <h2>We borrow from craft that has lasted.</h2>
  <div className="cx-grid" style={{ marginBottom: 48 }}>{CRAFT.map(([t, d]) => <div className="cx-card" key={t}><h3>{t}</h3><p>{d}</p></div>)}</div>
  <h2>What we stand for</h2>
  <div className="cx-grid" style={{ marginBottom: 48 }}>{VALUES.map(([t, d]) => <div className="cx-card" key={t}><h3>{t}</h3><p>{d}</p></div>)}</div>
  <div className="cx-cols" style={{ alignItems: "center" }}>
    <div><h2>Come and see how it is made.</h2><p className="cx-lede">Write to us about a studio visit, or about gifting.</p><div style={{ display: "flex", gap: 12 }}><Btn>Write to us</Btn><Btn ghost>Gifting</Btn></div></div>
    <div className="cx-card"><h3>The five steps</h3><p>From wax to wick, how a candle is made here.</p></div>
  </div>
</>);
export const AboutLight = mk(AboutBody, 1440);
export const AboutDark = mk(AboutBody, 1440, true);
export const AboutMobile = mk(AboutBody, 390);

/* ---------- Sold out ---------- */
const SoldBody = () => (
  <div className="cx-cols" style={{ alignItems: "start" }}>
    <img src={src(candle)} alt="" style={{ width: "100%", borderRadius: 6, aspectRatio: "1", objectFit: "contain", background: "rgba(36,28,23,.06)" }} />
    <div>
      <h1>Stone Candle</h1>
      <p className="cx-lede">₹950 · The White Hour · 150 g</p>
      <p className="cx-msg cx-bad">Sold out for now.</p>
      <form className="cx-form" style={{ marginTop: 16 }}>
        <div className="cx-f"><label>Tell me when it is back</label><input defaultValue="asha@example.com" /></div>
        <button type="button" className="cx-btn">Notify me</button>
      </form>
      <p className="cx-msg" style={{ marginTop: 16 }}>Only one email, when it is back. Nothing else.</p>
    </div>
  </div>
);
const LowBody = () => (
  <div className="cx-cols" style={{ alignItems: "start" }}>
    <img src={src(candle)} alt="" style={{ width: "100%", borderRadius: 6, aspectRatio: "1", objectFit: "contain", background: "rgba(36,28,23,.06)" }} />
    <div><h1>Stone Candle</h1><p className="cx-lede">₹950 · The White Hour · 150 g</p><p className="cx-msg">Only 3 left.</p><div style={{ marginTop: 16 }}><Btn>Add to cart</Btn></div></div>
  </div>
);
export const SoldOutLight = mk(SoldBody, 1440);
export const SoldOutMobile = mk(SoldBody, 390);
export const LowStockLight = mk(LowBody, 1440);

/* ---------- Admin ---------- */
const ROWS = [
  { id: "22N-4F9A21C7", m: "Online", t: "12/12/2026, 4:10 pm", e: "asha@example.com", l: ["Stone Candle × 1", "Morning Sandal × 2"], tot: 1850, s: "shipped", tr: "DL123456789IN" },
  { id: "22N-81C0D2E5", m: "COD", t: "11/12/2026, 9:42 am", e: "ravi@example.com", l: ["Temple Dhoop × 1"], tot: 580, s: "placed", tr: "" },
  { id: "22N-A07B33F1", m: "Online", t: "10/12/2026, 7:05 pm", e: "meera@example.com", l: ["Stone Candle × 2"], tot: 1900, s: "paid", tr: "" },
];
export const AdminOrders = () => (
  <main className="co" style={{ width: 1440, minHeight: 0, ...light }}>
    <header className="co-top"><b>Orders</b><a href="#" className="co-back">Sign out</a></header>
    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
      <thead><tr style={{ textAlign: "left" }}><th>Order</th><th>When</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th><th>Tracking</th></tr></thead>
      <tbody>{ROWS.map((o) => (
        <tr key={o.id} style={{ borderTop: "1px solid var(--line)", verticalAlign: "top" }}>
          <td style={{ padding: "10px 0" }}>{o.id}<br /><small>{o.m}</small></td><td>{o.t}</td><td>{o.e}</td><td>{o.l.map((x) => <div key={x}>{x}</div>)}</td><td>{inr(o.tot)}</td>
          <td><select defaultValue={o.s}>{["placed", "paid", "packed", "shipped", "delivered", "cancelled", "refunded"].map((s) => <option key={s}>{s}</option>)}</select></td>
          <td><input defaultValue={o.tr} style={{ width: 140 }} /></td>
        </tr>))}</tbody>
    </table>
  </main>
);
export const AdminSignIn = () => (
  <main className="co" style={{ width: 1440, minHeight: 480, ...light }}>
    <section className="co-empty"><h1>Admin</h1>
      <form onSubmit={(e) => e.preventDefault()}><div className="co-f"><label>Email</label><input defaultValue="owner@22north.in" /></div>
        <div className="co-sum" style={{ position: "static", padding: 0, border: 0, background: "none" }}><button>Send sign-in link</button></div></form>
    </section>
  </main>
);
export const AdminDenied = () => (
  <main className="co" style={{ width: 1440, minHeight: 0, ...light }}>
    <header className="co-top"><b>Orders</b><a href="#" className="co-back">Sign out</a></header>
    <p className="co-fail">This account is not allowed here.</p>
  </main>
);

/* ---------- Dark and mobile variants of content pages ---------- */
const WaitBody = () => (
  <div className="cx-center"><h1 style={{ fontSize: "clamp(36px,9cqw,64px)" }}>Waiting for payment</h1>
    <p className="cx-lede" style={{ margin: "0 auto 24px" }}>Order <b>22N-4F9A21C7</b>. We have not received your payment yet. This page updates by itself.</p>
    <div style={{ display: "flex", gap: 12, justifyContent: "center" }}><Btn>Check again</Btn><Btn ghost>Back to the shop</Btn></div></div>
);
export const WaitingLight = mk(WaitBody, 1440);
export const WaitingMobile = mk(WaitBody, 390);
const NFBody = () => <div className="cx-center"><h1>Lost the thread</h1><p className="cx-lede" style={{ margin: "0 auto 24px" }}>That page is not here. The shop is.</p><Btn>Back to the collection</Btn></div>;
export const NotFoundMobile = mk(NFBody, 390);
export const NotFoundDark = mk(NFBody, 1440, true);
const GiftBody = () => (<>
  <h1>Gifts that last past the last stick.</h1>
  <p className="cx-lede">Weddings, festivals, housewarmings and corporate occasions. Tell us what you need and we will put a set together.</p>
  <div className="cx-grid"><div className="cx-card"><h3>Weddings</h3><p>Hampers for families and guests.</p></div><div className="cx-card"><h3>Festivals</h3><p>Diwali sets, packed ready to give.</p></div><div className="cx-card"><h3>Corporate</h3><p>Bulk orders with your note inside.</p></div></div>
  <div style={{ marginTop: 32 }}><Btn>Write to gifts@22north.in</Btn></div>
</>);
export const GiftingLight = mk(GiftBody, 1440);
export const GiftingMobile = mk(GiftBody, 390);
const mkInfo = (title: string, intro: string, secs: [string, string][]) => () => (<>
  <h1>{title}</h1><p className="cx-lede">{intro}</p>
  <div className="cx-prose">{secs.map(([h, p]) => <section key={h}><h2>{h}</h2><p>{p}</p></section>)}</div>
</>);
export const CareLight = mk(mkInfo("Care and safety", "Burn it well and it will burn evenly.", [["Candles", "Trim the wick to 5 mm. Burn for up to four hours at a time. Keep away from drafts and children."], ["Incense and dhoop", "Use a holder or dish that can take heat. Never leave it burning unattended."]]), 1440);
export const PrivacyLight = mk(mkInfo("Privacy", "Draft. To be reviewed before launch.", [["What we collect", "Your name, address, phone and email, only to deliver your order."], ["Who sees it", "Our courier and our payment provider, only as needed."]]), 1440);
export const ShippingMobile = mk(mkInfo("Shipping and returns", "We ship across India.", [["Shipping", "Orders of ₹599 or more ship free. Below that, shipping is ₹49."], ["Returns", "Write to us within 7 days with a photo and we will replace or refund it."]]), 390);
