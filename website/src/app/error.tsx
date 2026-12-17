"use client";
import { Button } from "../ui";
import PageChrome from "../site/PageChrome";
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return <PageChrome><div className="cx-center"><h1>Something went wrong</h1><p className="cx-lede" style={{ margin: "0 auto 24px" }}>Your cart is safe. Please try again.</p><Button onClick={reset}>Try again</Button></div></PageChrome>;
}
