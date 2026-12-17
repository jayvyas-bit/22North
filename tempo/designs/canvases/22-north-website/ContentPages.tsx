import LightWick from "../../../../website/src/site/LightWick";
import type { ReactNode } from "react";
import Navbar from "./Navbar";
import Footer from "./Storyboard1";
import "./content-pages.css";
import incenseLit from "./assets/incense-lit.jpg";
import terracotta from "./assets/terracotta.jpg";
import candle from "./assets/candle-22n.png";
import bamboo from "./assets/bamboo.jpg";
import potter from "./assets/potter.jpg";
import flowers from "./assets/flowers-ritual.jpg";
import shelves from "./assets/clay-shelves.jpg";
import HomeBody from "../../../../website/src/site/HomeBody";

// Static boards of the content pages (contact, track, search, find, craft, order placed, 404, info).
// Copies of the live site's pages in website/src/app, with the navigation and data stubbed.
const light = { "--navy": "#241C17", "--bg": "#F9F4E8" } as React.CSSProperties;
const dark = { "--navy": "#F3E9D6", "--bg": "#241C17" } as React.CSSProperties;
const fLight = { "--cream": "#F9F4E8", "--navy": "#241C17", "--ember": "#E0A010" } as React.CSSProperties;
const fDark = { "--cream": "#241C17", "--navy": "#F3E9D6", "--ember": "#FCB414" } as React.CSSProperties;
const fcss = `.fm .nf-art path[fill="#ffffff"] { fill: var(--cream); } .fm linearGradient stop, .fm radialGradient stop { stop-color: #f5b020; }`;
const navDark = { "--navy": "#F3E9D6", "--bg": "#241C17", "--on": "#241C17", "--pill": "#40332B", "--page": "#150F0C" } as React.CSSProperties;

const Chrome = ({ width, night, children, count = 0 }: { width: number; night?: boolean; children: ReactNode; count?: number }) => (
  <div className={`cx${night ? " cx-night" : ""}`} style={{ ...(night ? dark : light), width }}>
    <Navbar style={{ ...(night ? navDark : {}), width }} cartCount={count} />
    <div className="cx-body">{children}</div>
    <div className="fm" style={{ width }}><style>{fcss}</style><Footer style={{ ...(night ? fDark : fLight), width }} /></div>
  </div>
);
const Btn = ({ children, ghost }: { children: ReactNode; ghost?: boolean }) => <a href="#" className={`cx-btn${ghost ? " ghost" : ""}`}>{children}</a>;

const ContactBody = () => (<>
  <div className="cx-search"><div className="cx-sq">
  <h1>Write to us.</h1>
  <p className="cx-lede">We read every message. Monday to Saturday, 10am to 6pm.</p></div>
  <div className="cx-sr cx-sr-form cx-sr-stack">
    <form className="cx-form">
      <div className="cx-f"><label>Your name</label><input /></div>
      <div className="cx-f"><label>Message</label><textarea /></div>
      <button type="button" className="cx-btn">Open in my mail app</button>
    </form>
    <div className="cx-stack">
      <div className="cx-card"><h3>Where is my order?</h3><p>Look it up with your order number and email.</p><Btn ghost>Track an order</Btn></div>
      <div className="cx-card"><h3>Gifting</h3><p>Weddings, festivals and corporate gifts: gifts@22north.in.</p><Btn ghost>How gifting works</Btn></div>
    </div>
  </div></div>
</>);

const FLOW = ["Order placed", "Packed", "Shipped", "Delivered"];
const TrackBody = () => (<>
  <div className="cx-search"><div className="cx-sq">
  <h1>Where is it?</h1>
  <p className="cx-lede">No account needed. Use the order number from your confirmation.</p></div>
  <div className="cx-sr cx-sr-form cx-sr-stack">
    <form className="cx-form">
      <div className="cx-f"><label>Order number</label><input defaultValue="22N-4F9A21C7" /></div>
      <div className="cx-f"><label>Email</label><input defaultValue="asha@example.com" /></div>
      <button type="button" className="cx-btn">Track</button>
    </form>
    <div className="cx-card"><h3>Shipped</h3>
      <ol className="cx-list" style={{ margin: "10px 0" }}>{FLOW.map((f, i) => <li key={f} style={{ opacity: i <= 2 ? 1 : .4 }}><span>{f}</span><span>{i <= 2 ? "●" : "○"}</span></li>)}</ol>
      <p>Tracking: <b>DL123456789IN</b></p>
      <ul className="cx-list"><li><span>Stone Candle</span><span>× 1</span></li><li><span>Morning Sandal</span><span>× 2</span></li></ul></div>
  </div></div>
</>);

const Res = ({ img, name, sub }: { img: string | { src: string }; name: string; sub: string }) => <a href="#" className="cx-res"><img src={typeof img === "string" ? img : img.src} alt="" /><span><b>{name}</b><small>{sub}</small></span></a>;
const SearchBody = () => (<div className="cx-search">
  <div className="cx-sq">
    <h1>“sandal”</h1>
    <p className="cx-count">2 results</p>
    <p className="cx-lede">Try “candle” or “dhoop”, or take the quiz.</p>
  </div>
  <div className="cx-sr">
    <Res img={incenseLit} name="Morning Sandal" sub="Incense · ₹450" />
    <Res img={terracotta} name="Temple Dhoop" sub="Dhoop · ₹540" />
  </div>
</div>);

const FindBody = () => (<div className="cx-ritual"><div className="cx-center">
  <p className="cx-stepno">Your light</p>
  <h1>Stone Candle</h1>
  <p className="cx-lede">Matches your feel.</p>
  <Res img={candle} name="See it" sub="Warm, woody, slow-burning." />
  <p><button type="button" className="cx-back">Start again</button></p>
</div></div>);

const STEPS: [string, string][] = [["Wax", "Soy and beeswax, melted slowly and never boiled, so the scent stays soft."], ["Scent", "Fragrance oil is stirred in at a set temperature, then left to rest."], ["Pour", "Each vessel is filled by hand, one at a time, on a steady surface."], ["Cure", "The candle sets and rests for days. A slow cure gives an even burn."], ["Trim the wick", "Before you light it, trim the wick to 5 mm."]];
const CraftBody = () => (<>
  <h1>Five slow steps.</h1>
  <p className="cx-lede">This is how a candle gets from raw wax to the shelf by your bed.</p>
  <div className="cx-steps">{STEPS.map(([t, d]) => <div className="cx-step" key={t}><div><h2 style={{ fontSize: 28 }}>{t}</h2><p>{d}</p></div></div>)}</div>
</>);

const PlacedBody = () => (
  <div className="cx-ritual"><div className="cx-center">
    <LightWick lit />
    <h1 style={{ fontSize: "clamp(36px,9cqw,64px)" }}>Order placed</h1>
    <p className="cx-lede" style={{ margin: "0 0 24px" }}>Thank you. Your order number is <b>22N-4F9A21C7</b>. We will email you when it ships.</p>
    <ul className="cx-list" style={{ textAlign: "left", marginBottom: 24 }}><li><span>Stone Candle × 1</span><span>₹950</span></li><li><span>Morning Sandal × 2</span><span>₹900</span></li><li style={{ fontWeight: 500 }}><span>Total</span><span>₹1,850</span></li></ul>
    <div style={{ display: "flex", gap: 12, justifyContent: "flex-start", flexWrap: "wrap" }}><Btn>Continue shopping</Btn><Btn ghost>Track this order</Btn></div>
    <p className="cx-msg" style={{ marginTop: 28, textAlign: "left" }}>Want your orders in one place? <a className="cx-link" href="#">Sign in with asha@example.com</a>. No password, we email you a link.</p>
  </div></div>
);
const NotFoundBody = () => <div className="cx-ritual"><div className="cx-center"><h1>Lost the thread</h1><p className="cx-lede" style={{ margin: "0 0 24px" }}>That page is not here. The shop is.</p><Btn>Back to the collection</Btn></div></div>;
const InfoBody = () => (<>
  <h1>Shipping and returns</h1>
  <p className="cx-lede">We ship across India. Rates and times are confirmed once our courier is signed.</p>
  <dl className="cx-facts">{[["₹599", "ships free"], ["₹49", "below that"], ["2–3 days", "to dispatch"], ["7 days", "to return"]].map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
  <div className="cx-prose">
    <section><h2>Shipping</h2><p>Orders of ₹599 or more ship free. Below that, shipping is ₹49. We dispatch within 2 to 3 working days and send tracking by email.</p></section>
    <section><h2>Pay on delivery</h2><p>Cash on delivery is available with an extra handling fee, shown at checkout before you place the order.</p></section>
    <section><h2>Returns</h2><p>If something arrives damaged or wrong, write to hello@22north.in within 7 days with a photo and we will replace or refund it.</p></section>
  </div>
  <p className="cx-closing">Questions? Write to <a href="mailto:hello@22north.in">hello@22north.in</a></p>
</>);
const AccountBody = () => (<>
  <h1>Your orders.</h1>
  <div className="cx-grid">
    <div className="cx-card"><h3>22N-4F9A21C7</h3><p>Shipped · ₹1,850<br />12/12/2026</p><ul className="cx-list"><li><span>Stone Candle</span><span>× 1</span></li></ul><p>Tracking: <b>DL123456789IN</b></p></div>
    <div className="cx-card"><h3>22N-81C0D2E5</h3><p>Delivered · ₹540<br />02/11/2026</p><ul className="cx-list"><li><span>Temple Dhoop</span><span>× 1</span></li></ul></div>
  </div>
</>);
const SignInBody = () => (<div className="cx-search">
  <div className="cx-sq">
    <h1>Your orders.</h1>
    <p className="cx-lede">No password. Enter your email and we send a sign-in link. You never need an account to buy.</p>
  </div>
  <div className="cx-sr cx-sr-form">
    <form className="cx-form"><div className="cx-f"><label>Email</label><input defaultValue="asha@example.com" /></div><button type="button" className="cx-btn">Send sign-in link</button></form>
  </div>
</div>);

const mk = (Body: () => React.ReactElement, width: number, night = false) => () => <Chrome width={width} night={night}><Body /></Chrome>;
export const ContactLight = mk(ContactBody, 1440);
export const ContactMobile = mk(ContactBody, 390);
export const TrackLight = mk(TrackBody, 1440);
export const TrackMobile = mk(TrackBody, 390);
export const SearchLight = mk(SearchBody, 1440);
export const FindLight = mk(FindBody, 1440);
export const FindMobile = mk(FindBody, 390);
export const CraftLight = mk(CraftBody, 1440);
export const PlacedLight = mk(PlacedBody, 1440);
export const PlacedDark = mk(PlacedBody, 1440, true);
export const NotFoundLight = mk(NotFoundBody, 1440);
export const InfoLight = mk(InfoBody, 1440);
export const SignInLight = mk(SignInBody, 1440);
export const AccountLight = mk(AccountBody, 1440);

// Home page: shared markup with the live site (website/src/site/HomeBody.tsx).
const homeImg = { hero: incenseLit, candle, incense: bamboo, dhoop: terracotta, potter, flowers, shelves };
const HomeBodyBoard = () => <HomeBody img={homeImg} />;
export const HomeLight = mk(HomeBodyBoard, 1440);
export const HomeDark = mk(HomeBodyBoard, 1440, true);
export const HomeMobile = mk(HomeBodyBoard, 390);
