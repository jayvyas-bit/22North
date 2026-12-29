"use client";
import { useEffect, useRef, useState } from "react";
import "./reviews.css";

type R = { id: number; name: string; rating: number; body: string; createdAt: string; photos?: string[] };
export type ReviewData = { reviews: R[]; count: number; average: number; sample?: boolean };

// Placeholder reviews so the section can be designed against. They only exist in `next dev`:
// NODE_ENV is inlined at build time, so none of this reaches production.
const SAMPLE: ReviewData = {
  sample: true,
  count: 5,
  average: 4.6,
  reviews: [
    { id: -1, name: "Sample A.", rating: 5, body: "Placeholder text. Throws a lovely, even scent without being heavy, and the vessel is worth keeping.", createdAt: "2026-01-01", photos: ["/assets/incense-lit.webp", "/assets/flowers-ritual.webp"] },
    { id: -2, name: "Sample B.", rating: 5, body: "Placeholder text. Arrived well packed and burned cleanly down to the last of the wax.", createdAt: "2026-01-01" },
    { id: -3, name: "Sample C.", rating: 4, body: "Placeholder text. Soft and warm, and it fills a small room within the hour.", createdAt: "2026-01-01", photos: ["/assets/clay-shelves.webp"] },
    { id: -4, name: "Sample D.", rating: 5, body: "Placeholder text. A good gift; the packaging felt considered.", createdAt: "2026-01-01" },
    { id: -5, name: "Sample E.", rating: 4, body: "Placeholder text. I would like a slightly stronger throw, but the fragrance itself is lovely.", createdAt: "2026-01-01" },
  ],
};
const stars = (n: number) => "★".repeat(n) + "☆".repeat(5 - n);

// Approved reviews of one product; null until loaded (or if the shop cannot be reached).
export function useReviews(slug: string) {
  const [d, setD] = useState<ReviewData | null>(null);
  useEffect(() => { let live = true; setD(null); fetch(`/api/reviews?slug=${encodeURIComponent(slug)}`).then((r) => r.ok ? r.json() : null).then((j) => live && (j && j.count > 0 ? setD(j) : process.env.NODE_ENV === "development" && setD(SAMPLE))).catch(() => { if (live && process.env.NODE_ENV === "development") setD(SAMPLE); }); return () => { live = false; }; }, [slug]);
  return d;
}

// Small rating next to the product name. Nothing at all until the first review exists.
export function RatingLink({ data }: { data: ReviewData | null }) {
  if (!data || data.count === 0) return null;
  return (
    <a className="pp-rate" href="#rvw-h" aria-label={`Rated ${data.average} out of 5 from ${data.count} ${data.count === 1 ? "review" : "reviews"}. Read reviews`}>
      <span aria-hidden="true" className="rvw-stars">{stars(Math.round(data.average))}</span>
      <b aria-hidden="true">{data.average}</b>
      <span aria-hidden="true">({data.count})</span>
    </a>
  );
}

// Reviews come only from verified buyers, approved by the owner.
export default function Reviews({ data }: { data: ReviewData | null }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const [big, setBig] = useState<{ u: string; name: string } | null>(null);
  const open = (p: { u: string; name: string }) => { setBig(p); dlg.current?.showModal(); };
  if (!data) return null;
  if (data.count === 0) {
    return (
      <section className="rvw rvw--empty" aria-labelledby="rvw-h">
        <h2 id="rvw-h" className="pp-h3">Reviews</h2>
        <p>No reviews yet. Only people who have bought this can write one.</p>
      </section>
    );
  }
  const all = data.reviews.flatMap((r) => (r.photos ?? []).map((u) => ({ u, name: r.name })));
  // A bar chart of one or two reviews says nothing, so the breakdown waits for three.
  const dist = [5, 4, 3, 2, 1].map((n) => ({ n, c: data.reviews.filter((r) => r.rating === n).length }));
  return (
    <section className="rvw" aria-labelledby="rvw-h">
      <h2 id="rvw-h" className="pp-h3">Reviews</h2>
      {data.sample && <p className="rvw-by">Sample reviews, shown only while developing. They never appear on the live site.</p>}
      <p className="rvw-sum"><span aria-hidden="true" className="rvw-stars">{stars(Math.round(data.average))}</span> <b>{data.average}</b> out of 5 from {data.count} {data.count === 1 ? "review" : "reviews"}</p>
      {data.count >= 3 && (
        <ul className="rvw-dist" aria-label="Ratings breakdown">
          {dist.map(({ n, c }) => (
            <li key={n}><span>{n} star{n === 1 ? "" : "s"}</span><i aria-hidden="true"><u style={{ width: `${(c / data.count) * 100}%` }} /></i><span>{c}</span></li>
          ))}
        </ul>
      )}
      {all.length > 0 && (
        <div className="rvw-gal">
          <h3 className="rvw-gal-h">Customers using it</h3>
          <ul>{all.slice(0, 8).map((p) => <li key={p.u}><button type="button" onClick={() => open(p)} aria-label={`Open photo from ${p.name}`}><img src={p.u} alt={`${p.name} using this`} loading="lazy" /></button></li>)}</ul>
        </div>
      )}
      <dialog ref={dlg} className="rvw-lb" onClick={(e) => e.target === dlg.current && dlg.current?.close()} onClose={() => setBig(null)} aria-label="Customer photo">
        {big && <><img src={big.u} alt={`${big.name} using this`} /><p>{big.name}, verified buyer</p></>}
        <button type="button" onClick={() => dlg.current?.close()} aria-label="Close photo">Close</button>
      </dialog>
      <ul className="rvw-list">
        {data.reviews.slice(0, 6).map((r) => (
          <li key={r.id}>
            <p className="rvw-stars" role="img" aria-label={`${r.rating} out of 5`}>{stars(r.rating)}</p>
            <p className="rvw-body">{r.body}</p>
            {!!r.photos?.length && <p className="rvw-ph">{r.photos.map((u) => <button type="button" key={u} onClick={() => open({ u, name: r.name })} aria-label={`Open photo from ${r.name}`}><img src={u} alt={`Photo from ${r.name}`} loading="lazy" /></button>)}</p>}
            <p className="rvw-by">{r.name}, verified buyer</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
