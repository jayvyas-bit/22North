"use client";
import { useEffect, useState } from "react";
import { inrPaise } from "../../../lib/money";

// Printable GST invoice. Opened with ?email= (from the confirmation page or the admin panel).
export default function Invoice({ id }: { id: string }) {
  const [d, setD] = useState<any>(null), [err, setErr] = useState("");
  useEffect(() => {
    // An old link carries ?email=. Move it out of the address bar at once so it stays out of history and later Referer headers, and send it in a header.
    let email = new URLSearchParams(location.search).get("email") ?? "";
    // Links inside the site hand the email over through a one-minute note instead of the address bar.
    try { const h = JSON.parse(localStorage.getItem("22n-inv") ?? "null"); localStorage.removeItem("22n-inv"); if (!email && h?.id === id && Date.now() - h.t < 60_000) email = String(h.email ?? ""); } catch { /* none */ }
    if (email) history.replaceState(null, "", location.pathname);
    const headers: Record<string, string> = {};
    if (email) headers["x-order-email"] = email;
    else { try { const k = Object.keys(localStorage).find((x) => x.startsWith("sb-") && x.endsWith("-auth-token")); const t = k && JSON.parse(localStorage.getItem(k) ?? "null")?.access_token; if (t) headers.authorization = `Bearer ${t}`; } catch { /* guests have no session */ } }
    fetch(`/api/orders/${id}/invoice`, { headers }).then(async (r) => r.ok ? setD(await r.json()) : setErr(r.status === 409 ? "This order has no invoice yet because it is not paid." : "We could not find that invoice. Check the link in your email.")).catch(() => setErr("Something went wrong."));
  }, [id]);
  const S: React.CSSProperties = { fontFamily: "system-ui, sans-serif", color: "#1c1a17", maxWidth: 760, margin: "0 auto", padding: "32px 24px", background: "#fff", minHeight: "100vh", width: "100%" };
  if (err) return <main style={S}><p>{err}</p></main>;
  if (!d) return <main style={S}><p>Loading…</p></main>;
  const tax = d.seller.gstin !== "";
  const th: React.CSSProperties = { textAlign: "left", padding: "8px 6px", borderBottom: "1px solid #ccc", fontSize: 13 }, td: React.CSSProperties = { padding: "8px 6px", borderBottom: "1px solid #eee", fontSize: 14 }, r: React.CSSProperties = { textAlign: "right" };
  return (
    <main style={S}>
      <style>{`@media print{.no-print{display:none!important}body{background:#fff}}`}</style>
      <div className="no-print" style={{ textAlign: "right", marginBottom: 16 }}><button onClick={() => window.print()} style={{ padding: "8px 16px", cursor: "pointer" }}>Print or save as PDF</button></div>
      <h1 style={{ margin: 0, fontSize: 24 }}>{tax ? "Tax invoice" : "Order receipt"}</h1>
      <p style={{ margin: "4px 0 20px", color: "#555" }}>Invoice no. {d.invoiceNo} · Order {d.id} · {new Date(d.date).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}{d.buyer?.state && <> · Place of supply: {d.buyer.state}</>}</p>
      <div style={{ display: "flex", gap: 32, flexWrap: "wrap", marginBottom: 24 }}>
        <div style={{ flex: 1, minWidth: 220 }}><b>Sold by</b><br />{d.seller.name || "22° North"}<br />{d.seller.address}{d.seller.gstin && <><br />GSTIN: {d.seller.gstin}</>}</div>
        <div style={{ flex: 1, minWidth: 220 }}><b>Billed and shipped to</b><br />{d.buyer ? <>{d.buyer.name}<br />{d.buyer.address}<br />{d.buyer.phone}</> : "—"}</div>
      </div>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr><th style={th}>Item</th><th style={th}>HSN/SAC</th><th style={{ ...th, ...r }}>Taxable value</th><th style={{ ...th, ...r }}>GST {d.rate}%</th><th style={{ ...th, ...r }}>Amount</th></tr></thead>
        <tbody>{d.rows.map((x: any, i: number) => <tr key={i}><td style={td}>{x.label}</td><td style={td}>{x.hsn}</td><td style={{ ...td, ...r }}>{inrPaise(x.taxable)}</td><td style={{ ...td, ...r }}>{inrPaise(x.tax)}</td><td style={{ ...td, ...r }}>{inrPaise(x.gross)}</td></tr>)}</tbody>
      </table>
      <div style={{ marginLeft: "auto", maxWidth: 320, marginTop: 16, fontSize: 14 }}>
        <Row l="Taxable value" v={inrPaise(d.taxablePaise)} />
        {d.within ? <><Row l={`CGST ${d.rate / 2}%`} v={inrPaise(Math.floor(d.taxPaise / 2))} /><Row l={`SGST ${d.rate / 2}%`} v={inrPaise(d.taxPaise - Math.floor(d.taxPaise / 2))} /></> : <Row l={`IGST ${d.rate}%`} v={inrPaise(d.taxPaise)} />}
        <Row l={d.method === "cod" ? "Total (cash on delivery)" : "Total paid"} v={inrPaise(d.totalPaise)} bold />
      </div>
      <p style={{ marginTop: 28, fontSize: 12, color: "#666" }}>Prices include GST. Payment: {d.method === "cod" ? "cash on delivery" : "online"}. This is a computer-generated document.</p>
    </main>
  );
}
const Row = ({ l, v, bold }: { l: string; v: string; bold?: boolean }) => <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 0", fontWeight: bold ? 700 : 400, borderTop: bold ? "1px solid #ccc" : undefined, marginTop: bold ? 6 : 0 }}><span>{l}</span><span>{v}</span></div>;
