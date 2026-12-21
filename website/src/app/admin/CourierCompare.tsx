"use client";
// Compact price comparison for a packed order: one row per courier, the cheapest tagged, one radio to choose.
// A price that could not be fetched never blocks shipping: that courier stays choosable.
import { useEffect, useState } from "react";
import { COURIER_NAME, type Courier, type Quote } from "../../server/couriers/model";
import type { Api } from "./AdminViews";
import { SkeletonBar, StatusPill } from "./ui";

/** Loads both prices for one order. `quotes` is null while loading, [] when there is nothing to compare. */
export function useQuotes(api: Api, id: string, on: boolean, mock?: Quote[]) {
  const [quotes, setQuotes] = useState<Quote[] | null>(mock ?? null);
  useEffect(() => {
    if (mock || !on) { setQuotes(mock ?? null); return; }
    let live = true; setQuotes(null);
    api(`/api/admin/orders?quotes=${id}`).then((r) => live && setQuotes(r.ok && Array.isArray(r.data?.quotes) ? r.data.quotes : []));
    return () => { live = false; };
  }, [api, id, on, mock]);
  return quotes;
}

/** The courier to start on: the cheapest that can deliver, else Delhivery. */
export const defaultCourier = (quotes: Quote[] | null): Courier => quotes?.find((q) => q.cheapest)?.courier ?? "delhivery";
/** A courier that said "we do not deliver there" cannot be chosen. One that just failed to answer still can. */
export const choosable = (q: Quote) => q.ok ? q.serviceable : true;

/** Courier prices come with paise (₹80.50), so show them; whole rupees stay plain. */
const price = (p: number) => "₹" + (p / 100).toLocaleString("en-IN", { minimumFractionDigits: p % 100 ? 2 : 0, maximumFractionDigits: 2 });
const note = (q: Quote) => !q.ok ? `Couldn't get a price from ${COURIER_NAME[q.courier]}${q.note ? `: ${q.note}` : ""}. You can still ship with it.` : q.note ?? "";

/** `charged` is what the customer paid for shipping and the COD fee, in paise: shown against the courier's cost so the difference is clear. */
export default function CourierCompare({ quotes, value, onChange, disabled, name = "courier", charged }: { quotes: Quote[] | null; value: Courier; onChange: (c: Courier) => void; disabled?: boolean; name?: string; charged?: number }) {
  if (quotes === null) return <div className="adx-cc" aria-busy="true" aria-label="Getting courier prices"><SkeletonBar h={56} /><SkeletonBar h={56} /></div>;
  if (!quotes.length) return null;
  const pick = quotes.find((q) => q.courier === value), lines = pick?.lines, cost = pick?.costPaise;
  return <><fieldset className="adx-cc" disabled={disabled}>
    <legend className="adx-cc-leg">Choose a courier</legend>
    {quotes.map((q) => {
      const can = choosable(q), on = value === q.courier, id = `${name}-${q.courier}`;
      return <label key={q.courier} htmlFor={id} className={"adx-cc-row" + (on ? " on" : "") + (can ? "" : " off")}>
        <input id={id} type="radio" name={name} className="adx-cc-radio" checked={on} disabled={!can} onChange={() => onChange(q.courier)} />
        <span className="adx-cc-main">
          <span className="adx-cc-name"><b>{COURIER_NAME[q.courier]}</b>{q.cheapest && <StatusPill tone="ok">Cheapest</StatusPill>}</span>
          <small className="adx-cc-meta">
            {q.ok && q.serviceable ? "Delivers here" : q.ok ? "Does not deliver here" : "Price unavailable"}
            {q.etaDays ? ` · about ${q.etaDays} ${q.etaDays === 1 ? "day" : "days"}` : ""}
          </small>
          {note(q) && <small className="adx-cc-note">{note(q)}</small>}
        </span>
        <span className="adx-cc-price">{typeof q.costPaise === "number" ? price(q.costPaise) : "–"}</span>
      </label>;
    })}
  </fieldset>
    {lines && typeof cost === "number" && <details className="adx-cc-bd">
      <summary>Cost breakdown, {COURIER_NAME[value]}</summary>
      <dl>
        {lines.map((l) => <div key={l.label}><dt>{l.label}</dt><dd>{price(l.paise)}</dd></div>)}
        <div className="tot"><dt>{COURIER_NAME[value]} charges you</dt><dd>{price(cost)}</dd></div>
        {typeof charged === "number" && <>
          <div><dt>Customer paid for shipping and COD fee</dt><dd>{price(charged)}</dd></div>
          <div className="tot"><dt>{charged >= cost ? "Left over" : "Short by"}</dt><dd>{price(Math.abs(charged - cost))}</dd></div>
        </>}
      </dl>
    </details>}
  </>;
}
