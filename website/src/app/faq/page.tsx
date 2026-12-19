import type { Metadata } from "next";
import { pageMeta } from "../../lib/seo";
import { faqAsInfo } from "../../site/content-schema";
import { getContent } from "../../server/content";
import InfoView from "../[page]/InfoView";

export const metadata: Metadata = pageMeta("Questions", "Quick answers on delivery, shipping, cash on delivery, returns and care.", "/faq");
export default async function Page() { return <InfoView info={faqAsInfo((await getContent()).faq)} />; }
