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
        {posts.map((p) => <li key={p.slug}><span>{p.title}</span><Link to={`/journal/${p.slug}`} label={p.title}>Read</Link></li>)}
      </ul>
    </PageChrome>
  );
}
