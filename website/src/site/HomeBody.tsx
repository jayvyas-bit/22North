import Link from "./Link";
import "./home.css";

export type HomeImg = { hero: string; candle: string; incense: string; dhoop: string; potter: string; flowers: string; shelves: string };

const CATS: [string, string, string][] = [
  ["Incense", "Rolled by hand on bamboo", "incense"],
  ["Dhoop", "Dense, resinous, slow", "dhoop"],
  ["Cones", "Twenty-five minutes each", "dhoop"],
  ["Candles", "Poured into stone", "candle"],
  ["Decor", "Thrown in clay", "shelves"],
];
const PICKS: { name: string; note: string; price: string; slug: string; img: keyof HomeImg }[] = [
  { name: "Stone Candle", note: "Poured by hand into stone", price: "₹950", slug: "stone-candle", img: "candle" },
  { name: "Morning Sandal", note: "A slow, even burn", price: "₹450", slug: "morning-sandal", img: "incense" },
  { name: "Temple Dhoop", note: "Dense, resinous, slow", price: "₹540", slug: "temple-dhoop", img: "dhoop" },
];
const RITUALS: [string, string][] = [
  ["Morning", "Sandal and light woods to start the day clear."],
  ["Evening", "Resins and warm candles for when the house slows down."],
  ["Gifting", "Sets packed and ready to give, with a note."],
];

// The home page. Pure markup so the live site and the canvas share it.
export default function HomeBody({ img }: { img: HomeImg }) {
  return (
    <>
      <section className="cx-ritual hm-hero">
        <div className="hm-hero-in">
          <div className="hm-hero-text">
            <h1>Light something<br />slowly.</h1>
            <p className="cx-lede">Incense, dhoop, candles and home decor, made by hand in small batches in Ahmedabad.</p>
            <div className="hm-cta">
              <Link to="/collections" label="Collections" className="cx-btn">Shop the collection</Link>
              <Link to="/find" label="Find your scent" className="cx-btn ghost">Find your scent</Link>
            </div>
          </div>
          <img className="hm-hero-img" src={img.hero} alt="Incense burning on a clay holder" />
        </div>
      </section>

      <section className="hm-cats" aria-label="Shop by category">
        {CATS.map(([n, d], i) => (
          <Link key={n} to="/collections" label="Collections" className="hm-cat">
            <span className="hm-no">0{i + 1}</span>
            <span className="hm-cat-name">{n}</span>
            <span className="hm-cat-note">{d}</span>
          </Link>
        ))}
      </section>

      <section className="hm-picks">
        <div className="hm-head"><h2>Made this season</h2><Link to="/collections" label="Collections" className="hm-more">See everything</Link></div>
        <div className="hm-grid">
          {PICKS.map((p) => (
            <Link key={p.slug} to={`/products/${p.slug}`} label={p.name} className="hm-pick">
              <span className="hm-pick-img"><img src={img[p.img]} alt={p.name} /></span>
              <span className="hm-pick-row"><b>{p.name}</b><span>{p.price}</span></span>
              <span className="hm-pick-note">{p.note}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="cx-sec hm-craft">
        <h2>Made slowly, by people.</h2>
        <div>
          <img className="cx-fig" src={img.potter} alt="A potter inspecting her work" />
          <p className="cx-lede">Every stick is rolled, every candle poured and every vessel thrown by hand. Small batches, real ingredients, nothing rushed.</p>
          <p><Link to="/about" label="About" className="hm-more">Read our story</Link></p>
        </div>
      </section>

      <section className="hm-rituals">
        {RITUALS.map(([n, d]) => (
          <Link key={n} to="/collections" label="Collections" className="hm-ritual">
            <h3>{n}</h3><p>{d}</p>
          </Link>
        ))}
      </section>

      <section className="cx-ritual hm-find">
        <div className="hm-find-in">
          <h2>Not sure where to start?</h2>
          <p className="cx-lede">Two questions about your evening, and we will point you to one light.</p>
          <Link to="/find" label="Find your scent" className="cx-btn">Find your scent</Link>
        </div>
      </section>
    </>
  );
}
