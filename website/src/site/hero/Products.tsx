"use client";
import { useEffect, useState } from "react";
import { Button } from "../../ui";
import { useCatalog } from "../catalog-context";
import { useNav } from "../navctx";
import { useLights, NIGHT_PAGE } from "../lights";
import { Tile, toTile } from "../CollectionsPage";
import type { CartLine } from "../CartDrawer";
import "../collections.css";
import "./Products.css";

/* Home page shop: the same tiles as the Collections page (hover image, quick add, sold-out state), first four products, then a button to the full collection. */
export default function Products() {
  const items = useCatalog().slice(0, 4).map(toTile);
  const [lights] = useLights();
  const nav = useNav();
  const catalog = useCatalog();
  const [stock, setStock] = useState<Record<string, number>>({});
  useEffect(() => {
    try { const c = sessionStorage.getItem("22n-stock"); if (c) setStock(JSON.parse(c)); } catch { /* storage blocked */ }
    fetch("/api/stock").then((r) => (r.ok ? r.json() : {})).then((d) => { setStock(d); try { sessionStorage.setItem("22n-stock", JSON.stringify(d)); } catch { /* storage blocked */ } }).catch(() => {});
  }, []);
  // The page's bag listens for this event, adds the line and opens the drawer.
  const add = (l: Omit<CartLine, "qty">) => window.dispatchEvent(new CustomEvent("22n-bag-add", { detail: l }));
  // Same page shutter as every other link; without the app shell it is a plain navigation.
  const go = (label: string, to: string) => (nav ? nav.go(label, to) : void (window.location.href = to));
  if (!items.length) return null;
  return (
    <section className="pr" aria-labelledby="pr-h">
      <div className="pr-head">
        <h2 id="pr-h" className="pr-title">Shop</h2>
        <Button href="/collections" onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return; e.preventDefault(); go("Collections", "/collections"); }}>View all products</Button>
      </div>
      <div className="cp pr-cp" data-n={items.length} style={lights ? undefined : NIGHT_PAGE}>
        <div className="cp-grid">
          {items.map((p) => <Tile key={p.id} p={p} stock={stock} onAdd={add} onOpen={(id) => { const d = catalog.find((x) => x.id === id); if (d) go(d.name, `/products/${d.slug}`); }} />)}
        </div>
      </div>
    </section>
  );
}
