import type { Metadata } from "next";
import { faqAsInfo } from "../../site/content-schema";
import { getContent } from "../../server/content";
import InfoView from "../[page]/InfoView";

export const metadata: Metadata = { title: "Questions", description: "Quick answers to what people ask us most." };
export default async function Page() { return <InfoView info={faqAsInfo((await getContent()).faq)} />; }
