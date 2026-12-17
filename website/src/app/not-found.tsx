import Link from "../site/Link";
import PageChrome from "../site/PageChrome";
export const metadata = { title: "Page not found" };
export default function NotFound() {
  return <PageChrome><div className="cx-ritual"><div className="cx-center"><h1>Lost the thread</h1><p className="cx-lede" style={{ margin: "0 auto 24px" }}>That page is not here. The shop is.</p><Link to="/" label="Collections" className="cx-btn">Back to the collection</Link></div></div></PageChrome>;
}
