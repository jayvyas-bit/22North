import "./announcement.css";
import type { Resolved } from "./content-schema";

// Slim bar above the page. Text, link and on/off come from Admin > Site content.
export default function Announcement({ a }: { a: Resolved["announcement"] }) {
  if (!a.on || !a.text) return null;
  return <div className="an-bar" role="region" aria-label="Announcement">{a.link ? <a href={a.link}>{a.text}</a> : <span>{a.text}</span>}</div>;
}
