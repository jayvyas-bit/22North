"use client";
import { useEffect, useState } from "react";
import "./reviews.css";

type R = { id: number; name: string; rating: number; body: string; createdAt: string };
const stars = (n: number) => "★".repeat(n) + "☆".repeat(5 - n);
// Reviews from buyers, approved by the owner. Hidden entirely until the first one exists.
export default function Reviews({ slug }: { slug: string }) {
  const [d, setD] = useState<{ reviews: R[]; count: number; average: number } | null>(null);
  useEffect(() => { let live = true; fetch(`/api/reviews?slug=${encodeURIComponent(slug)}`).then((r) => r.ok ? r.json() : null).then((j) => live && j && setD(j)).catch(() => {}); return () => { live = false; }; }, [slug]);
  if (!d || d.count === 0) return null;
  return (
    <section className="rvw" aria-labelledby="rvw-h">
      <h2 id="rvw-h" className="pp-h3">Reviews</h2>
      <p className="rvw-sum"><span aria-hidden="true" className="rvw-stars">{stars(Math.round(d.average))}</span> <b>{d.average}</b> out of 5 from {d.count} {d.count === 1 ? "review" : "reviews"}</p>
      <ul className="rvw-list">
        {d.reviews.slice(0, 6).map((r) => (
          <li key={r.id}>
            <p className="rvw-stars" role="img" aria-label={`${r.rating} out of 5`}>{stars(r.rating)}</p>
            <p className="rvw-body">{r.body}</p>
            <p className="rvw-by">{r.name}, verified buyer</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
