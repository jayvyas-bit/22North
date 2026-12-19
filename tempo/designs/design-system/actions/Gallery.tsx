import { Button } from "../../../../website/src/ui";

const frame: React.CSSProperties = { width: 900, padding: 48, background: "#F9F4E8", color: "#241C17", fontFamily: "var(--font-body)", boxSizing: "border-box" };
const cap: React.CSSProperties = { fontSize: 12, letterSpacing: ".16em", textTransform: "uppercase", opacity: .7, margin: "32px 0 12px" };

export default function Gallery() {
  return (
    <div style={frame}>
      <h1 style={{ fontFamily: "var(--font-display)", fontSize: 48, margin: 0, fontWeight: 400 }}>Button</h1>
      <p style={{ maxWidth: 520 }}>One pill action control. Use one primary per surface; everything else is ghost.</p>
      <div style={cap}>Variants</div>
      <div style={{ display: "flex", gap: 16 }}><Button>Add to cart</Button><Button variant="ghost">Keep browsing</Button></div>
      <div style={cap}>As a link</div>
      <div style={{ display: "flex", gap: 16 }}><Button href="/">Back to the shop</Button><Button variant="ghost" href="/about">Our story</Button></div>
      <div style={cap}>Disabled</div>
      <div style={{ display: "flex", gap: 16 }}><Button disabled>Sold out</Button><Button variant="ghost" disabled>Notify me</Button></div>
    </div>
  );
}
