import "../../../../website/src/ui/tokens.css";

const swatch = (name: string, hex: string, note: string) => ({ name, hex, note });
const PALETTE = [
  swatch("--ink-900", "#241C17", "Body text, primary button"),
  swatch("--paper-50", "#F9F4E8", "Page background"),
  swatch("--ember-500", "#E0A010", "Flame accent (light)"),
  swatch("--ember-400", "#FCB414", "Flame accent (dark)"),
  swatch("--cream-200", "#F3E9D6", "Text on dark"),
  swatch("--umber-900", "#241C17", "Dark page"),
  swatch("--umber-700", "#40332B", "Dark raised surface"),
  swatch("--clay-100", "#F6DDD6", "Error surface"),
  swatch("--clay-900", "#6E1F10", "Error text"),
  swatch("--clay-600", "#A8321E", "Error border / field text"),
];
const SPACE = [4, 8, 12, 16, 24, 32, 48, 72];
const RADII = [["--radius-sm", 4], ["--radius-md", 6], ["--radius-pill", 999]] as const;

const frame: React.CSSProperties = { width: 1100, padding: 48, background: "#F9F4E8", color: "#241C17", fontFamily: "var(--font-body)", boxSizing: "border-box" };
const h: React.CSSProperties = { fontSize: 12, letterSpacing: ".16em", textTransform: "uppercase", margin: "40px 0 16px", opacity: .7 };

export default function Tokens() {
  return (
    <div style={frame}>
      <h1 style={{ fontFamily: "var(--font-display)", fontSize: 56, margin: 0, fontWeight: 400 }}>22° North tokens</h1>
      <p style={{ maxWidth: 560, lineHeight: 1.5 }}>Every value below is defined in <code>website/src/ui/tokens.css</code>. Components read these names; night mode swaps only the semantic tokens.</p>

      <h2 style={h}>Palette</h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 16 }}>
        {PALETTE.map((p) => (
          <div key={p.name}>
            <div style={{ height: 72, borderRadius: 6, background: `var(${p.name})`, border: "1px solid rgba(36,28,23,.2)" }} />
            <div style={{ fontSize: 13, marginTop: 8 }}><b>{p.name}</b><br />{p.hex}<br /><span style={{ opacity: .65 }}>{p.note}</span></div>
          </div>
        ))}
      </div>

      <h2 style={h}>Type</h2>
      <div style={{ display: "grid", gap: 12 }}>
        <div style={{ fontFamily: "var(--font-display)", fontSize: 64, lineHeight: 1 }}>Redmarsh display</div>
        <div style={{ fontSize: 26 }}>--fs-h3 · transat body 26px</div>
        <div style={{ fontSize: 16 }}>--fs-body · transat body 16px, line height 1.5, for all running text.</div>
      </div>

      <h2 style={h}>Space (4px base)</h2>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 16 }}>
        {SPACE.map((s, i) => (
          <div key={s} style={{ textAlign: "center", fontSize: 12 }}>
            <div style={{ width: s, height: s, background: "#241C17", margin: "0 auto 6px" }} />--space-{i + 1}<br />{s}px
          </div>
        ))}
      </div>

      <h2 style={h}>Radius</h2>
      <div style={{ display: "flex", gap: 24 }}>
        {RADII.map(([n, r]) => (
          <div key={n} style={{ fontSize: 12, textAlign: "center" }}>
            <div style={{ width: 120, height: 48, border: "1.5px solid #241C17", borderRadius: r, marginBottom: 6 }} />{n}<br />{r === 999 ? "999px" : r + "px"}
          </div>
        ))}
      </div>

      <h2 style={h}>Night mode</h2>
      <div className="cx-night" style={{ padding: 24, borderRadius: 6, background: "var(--bg)", color: "var(--navy)", border: "1px solid var(--line)" }}>
        <b>--bg</b> {"→"} #241C17 · <b>--navy</b> {"→"} #F3E9D6 · <b>--ember</b> {"→"} #FCB414
      </div>
    </div>
  );
}
