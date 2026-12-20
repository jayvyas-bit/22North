"use client";
import { useMemo } from "react";
import { checkAddress, sameAddressElsewhere, type AddrIn } from "../../server/address-check";
import { InlineStatus } from "./ui";

/** "Check before shipping": plain warnings about the delivery address and phone. Shows a small green line when nothing looks wrong.
 *  `others` (optional) lets it spot the same address or phone on other orders. Usage: <AddressCheck addr={addr} others={...} /> */
export default function AddressCheck({ addr, others }: { addr: AddrIn | null; others?: (AddrIn & { id: string })[] }) {
  const warnings = useMemo(() => (addr ? [...checkAddress(addr), ...(others ? sameAddressElsewhere(addr, others) : [])] : []), [addr, others]);
  if (!addr) return null;
  if (!warnings.length) return <InlineStatus tone="ok">Address and phone look fine</InlineStatus>;
  const stop = warnings.some((w) => w.level === "stop");
  return <div className="adx-addrcheck" role="status" aria-label="Check before shipping">
    <InlineStatus tone={stop ? "bad" : "warn"} detail={warnings.map((w) => <span key={w.code}>{w.text}<br /></span>)}>{stop ? "Fix before shipping" : "Check before shipping"}</InlineStatus>
  </div>;
}
