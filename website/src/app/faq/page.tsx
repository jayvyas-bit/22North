import type { Metadata } from "next";
import { pageMeta } from "../../lib/seo";
import { faqAsInfo } from "../../site/content-schema";
import { getContent } from "../../server/content";
import { faqLd, breadcrumbLd, ldString } from "../../lib/jsonld";
import InfoView from "../[page]/InfoView";

export const metadata: Metadata = pageMeta("Questions", "Quick answers on delivery, shipping, cash on delivery, returns and care.", "/faq");
export default async function Page() {
  const faq = (await getContent()).faq;
  return <>
    {faq.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldString(faqLd(faq)) }} />}
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldString(breadcrumbLd([{ name: "Home", path: "/" }, { name: "Questions", path: "/faq" }])) }} />
    <InfoView info={faqAsInfo(faq)} />
  </>;
}
