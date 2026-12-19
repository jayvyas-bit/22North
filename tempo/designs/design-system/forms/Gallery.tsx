import { TextField } from "../../../../website/src/ui";

const frame: React.CSSProperties = { width: 900, padding: 48, background: "#F9F4E8", color: "#241C17", fontFamily: "var(--font-body)", boxSizing: "border-box" };

export default function Gallery() {
  return (
    <div style={frame}>
      <h1 style={{ fontFamily: "var(--font-display)", fontSize: 48, margin: 0, fontWeight: 400 }}>TextField</h1>
      <p style={{ maxWidth: 520 }}>Always labelled. Errors sit under the field and are announced.</p>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24 }}>
        <TextField label="Email" type="email" placeholder="you@example.com" />
        <TextField label="Pincode" hint="Six digits" defaultValue="560001" />
        <TextField label="Phone" error="Enter a 10-digit mobile number" defaultValue="98" />
        <TextField label="Gift note" multiline placeholder="Say something kind" />
      </div>
    </div>
  );
}
