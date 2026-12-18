"use client";
import PageChrome from "../../site/PageChrome";
import Link from "../../site/Link";
import type { Post } from "../../site/journal";

export default function JournalIndex({ posts }: { posts: Post[] }) {
  return (
    <PageChrome>
      <h1>Journal</h1>
      <p className="cx-lede">Notes on burning, caring for and choosing what we make.</p>
      <ul className="cx-routes">
        {posts.map((p) => <li key={p.slug}><Link to={`/journal/${p.slug}`} label={p.title}>{p.title}</Link><span>{new Date(p.date).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}</span><p>{p.intro}</p></li>)}
      </ul>
    </PageChrome>
  );
}
