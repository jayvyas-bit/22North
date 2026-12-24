"use client";
import { useEffect } from "react";

// When someone arrives from one of our emails, remember which one for 7 days, so an order placed after can be credited to it,
// and count the visit once. Only the campaign name is kept: no id, no email address.
export default function EmailSource() {
  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search), c = q.get("utm_campaign") ?? "";
      if (q.get("utm_medium") !== "email" || !/^[a-z0-9-]{1,40}$/.test(c)) return;
      localStorage.setItem("22n-src", JSON.stringify({ c, t: Date.now() }));
      if (sessionStorage.getItem("22n-visit") === c) return;
      sessionStorage.setItem("22n-visit", c);
      fetch("/api/email-visit", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ c }), keepalive: true }).catch(() => {});
    } catch { /* storage blocked: nothing is counted, nothing breaks */ }
  }, []);
  return null;
}
