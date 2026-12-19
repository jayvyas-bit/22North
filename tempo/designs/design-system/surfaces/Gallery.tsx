import { Card, Chip, Message } from "../../../../website/src/ui";

const frame: React.CSSProperties = { width: 900, padding: 48, background: "#F9F4E8", color: "#241C17", fontFamily: "var(--font-body)", boxSizing: "border-box" };
const cap: React.CSSProperties = { fontSize: 12, letterSpacing: ".16em", textTransform: "uppercase", opacity: .7, margin: "32px 0 12px" };

export default function Gallery() {
  return (
    <div style={frame}>
      <h1 style={{ fontFamily: "var(--font-display)", fontSize: 48, margin: 0, fontWeight: 400 }}>Surfaces & feedback</h1>
      <div style={cap}>Card</div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <Card title="Shipping">Free over ₹599. Dispatched in two days.</Card>
        <Card title="Care & safety" href="/care">Burn, trim and snuff the right way.</Card>
      </div>
      <div style={cap}>Chip</div>
      <div style={{ display: "flex", gap: 12 }}><Chip selected>Evening</Chip><Chip>Morning</Chip><Chip>Gifting</Chip></div>
      <div style={cap}>Message</div>
      <div style={{ display: "grid", gap: 12 }}>
        <Message>We will email you when it is back.</Message>
        <Message tone="error">Payment failed. You were not charged.</Message>
      </div>
    </div>
  );
}
