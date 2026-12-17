import "./about-page.css";
import Footer from "./Storyboard1";
import heroArt from "./assets/footer-art.png";
import imgIncense from "./assets/incense-lit.jpg";
import imgFlowers from "./assets/flowers-ritual.jpg";
import imgTerracotta from "./assets/terracotta.jpg";
import imgShelves from "./assets/clay-shelves.jpg";
import imgBamboo from "./assets/bamboo.jpg";
import imgClay from "./assets/clay-white.jpg";
import imgPotter from "./assets/potter.jpg";

const links = ["shop", "about", "gifting", "journal", "cart (0)"];

const range = [
  ["incense sticks", "Bamboo-core sticks, rolled by hand.", imgIncense, "A lit incense stick in a brass holder"],
  ["dhoop and cones", "Pressed and shaped, burned on a dish.", imgFlowers, "Flowers and a small flame"],
  ["candles", "Poured slowly into terracotta.", imgTerracotta, "Terracotta jars in warm light"],
  ["home decor", "Holders, dishes and things to keep.", imgShelves, "Handmade clay pieces on shelves"],
];
const steps = [
  ["01", "we blend", "Flowers, woods and resins", "Every blend starts with ingredients we can name: dried flowers, ground woods, warmed resins. We build a scent slowly, test it in real rooms, and change it until it is right.", imgFlowers],
  ["02", "we roll", "One stick at a time", "Each stick is rolled on its bamboo core by hand, the way it has been done in India for generations. Hands can feel when the paste is right in a way a machine cannot.", imgBamboo],
  ["03", "we cure", "Time is an ingredient", "Sticks and cones dry slowly in open air before they are packed. A slow cure is why they burn evenly and smell of the plant, not of smoke.", imgClay],
];
const craft = [
  ["incense", "Burned in India for thousands of years, from the Vedic texts to temples and homes today."],
  ["block printing", "Our boxes borrow from the old block-printing traditions of Gujarat and Rajasthan."],
  ["terracotta", "Hand-thrown clay, the oldest holder there is, fired and finished by potters."],
];
const values = [
  ["real ingredients", "Plants, woods, resins and essential oils. We tell you what is in every box."],
  ["made by hand", "Rolled, poured and packed by people, in small batches."],
  ["made to keep", "Holders and dishes you will keep long after the last stick has burned."],
  ["light on the earth", "Paper packaging and materials chosen to leave little behind."],
];

export default function AboutPage() {
  return (
    <div className="ap">
      <header className="ap-hero">
        <nav className="ap-nav">
          <a className="logo" href="#" aria-label="22 degrees North, home">22° north</a>
          <ul>
            {links.map((l) => (
              <li key={l}><a href="#" aria-current={l === "about" ? "page" : undefined}>{l}</a></li>
            ))}
          </ul>
        </nav>
        <h1>made slowly,<br />lit gently.</h1>
        <img className="art" src={heroArt} alt="A balanced stack of 22° North boxes, a candle and terracotta pieces" />
        <p className="lede">Incense, dhoop, candles and home decor, made by hand in Ahmedabad.</p>
        <div className="bar">
          <a className="dark" href="#">menu</a>
          <a href="#">shop</a>
          <a href="#">book a visit</a>
        </div>
        <span className="hint">scroll to explore ↓</span>
      </header>

      <section className="ap-name">
        <span className="eyebrow">the name</span>
        <h2>A line of latitude, and the sun that stands above it.</h2>
        <div className="cols">
          <p>22° North is a line that crosses western India, a little south of the Tropic of Cancer. Here, twice a year, the midday sun stands almost directly overhead. It is a place of strong light, long dry summers and slow evenings.</p>
          <p>It is the light we think of when we make things: the sun that dries the flowers and cures the sticks, and the golden hour in which most of them are lit. The small ring in our name is the degree sign, and also a small sun.</p>
        </div>
      </section>

      <section className="ap-story">
        <span className="eyebrow">our story</span>
        <h2>Incense is old. We wanted to make it with care again.</h2>
        <div className="body">
          <p>People in India have burned incense for thousands of years. It appears in the Vedic texts, in temples and in ordinary homes, and the word dhoop is as familiar as the smell itself.</p>
          <p>The bamboo-stick method most of us know today is more recent, from the end of the nineteenth century. Since then agarbatti has grown into one of the country's great home industries, giving work to around four lakh people, most of them women.</p>
          <p>We started 22° North from a simple belief: a stick burned in your home should be made with the same care as anything else you keep there. So we use ingredients we can name, we work in small batches, and we make every piece by hand in our studio in Ahmedabad.</p>
        </div>
      </section>

      <section className="ap-make">
        <span className="eyebrow">what we make</span>
        <div className="grid">
          {range.map(([t, d, src, alt]) => (
            <a href="#" key={t}>
              <div className="ph"><img src={src} alt={alt} /></div>
              <h4>{t}</h4>
              <p>{d}</p>
            </a>
          ))}
        </div>
      </section>

      <section className="ap-steps">
        <span className="eyebrow">how it is made</span>
        {steps.map(([n, t, h, p, src]) => (
          <div className="step" key={n}>
            <span className="n">{n}</span>
            <h3>{t}</h3>
            <div className="tx"><h4>{h}</h4><p>{p}</p></div>
            <div className="ph"><img src={src} alt={t} /></div>
          </div>
        ))}
      </section>

      <section className="ap-craft">
        <h2>We borrow from craft that has lasted.</h2>
        <div className="row">
          {craft.map(([t, d]) => (<div key={t}><h5>{t}</h5><p>{d}</p></div>))}
        </div>
      </section>

      <section className="ap-values">
        <span className="eyebrow">what we stand for</span>
        <div className="row">
          {values.map(([t, d], i) => (<div key={t}><span>0{i + 1}</span><h5>{t}</h5><p>{d}</p></div>))}
        </div>
      </section>

      <section className="ap-visit">
        <div className="ph"><img src={imgPotter} alt="A potter inspecting her work in the studio" /></div>
        <div className="t">
          <h2>Come and see how it is made.</h2>
          <p>Visit our studio in Ahmedabad, or write to us about gifting for weddings, homes and corporate occasions.</p>
          <div className="b"><a href="#">book a visit</a><a href="#">gifting enquiry</a></div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
