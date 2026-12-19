"use client";
import type { ReactNode } from "react";
import { SkeletonRows } from "./Skeletons";

/** One column. `render` returns the cell. `num` right-aligns numbers (tabular digits). `primary` marks the column used as the card title on phones.
 *  `actions` marks a column of buttons: on phones it moves to the foot of the card. `hideLabel` drops the "Label:" prefix in the mobile card (useful for badges). */
export type Col<T> = { key: string; header: ReactNode; render: (row: T) => ReactNode; num?: boolean; primary?: boolean; actions?: boolean; hideLabel?: boolean; width?: string };

/** A table that behaves: sticky header, right-aligned numbers, whole-row click with keyboard (Tab to a row, Enter or Space to open), a loading skeleton and an empty state built in.
 *  `mobileCards` (use it for any table with an action column) swaps the table for stacked cards under 640px, so no horizontal scrolling and no tiny buttons.
 *  Without it, the table scrolls sideways on phones. `rowLabel` gives each clickable row a name for screen readers. `maxHeight` caps the scroll area so the header can stick. */
export function DataTable<T>({ columns, rows, rowKey, onRowClick, rowLabel, loading, empty, mobileCards, maxHeight }: { columns: Col<T>[]; rows: T[]; rowKey: (row: T) => string; onRowClick?: (row: T) => void; rowLabel?: (row: T) => string; loading?: boolean; empty?: ReactNode; mobileCards?: boolean; maxHeight?: string }) {
  if (loading) return <SkeletonRows rows={5} cols={Math.min(columns.length, 5)} />;
  if (!rows.length) return <>{empty ?? null}</>;
  const click = (r: T) => (onRowClick ? { onClick: () => onRowClick(r), onKeyDown: (e: React.KeyboardEvent) => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onRowClick(r); } }, tabIndex: 0, "aria-label": rowLabel?.(r) } : {});
  const title = columns.find((c) => c.primary) ?? columns.find((c) => !c.actions)!, acts = columns.filter((c) => c.actions), rest = columns.filter((c) => c !== title && !c.actions);
  return (
    <div className={"adx-dt" + (mobileCards ? " cards" : "")}>
      <div className="adx-dt-scroll" style={maxHeight ? { maxHeight } : undefined}>
        <table className="adx-table">
          <thead><tr>{columns.map((c) => <th key={c.key} className={c.num ? "num" : undefined} style={c.width ? { width: c.width } : undefined} scope="col">{c.header}</th>)}</tr></thead>
          <tbody>{rows.map((r) => <tr key={rowKey(r)} className={onRowClick ? "adx-rowclick" : undefined} {...click(r)}>{columns.map((c) => <td key={c.key} className={c.num ? "num" : undefined} onClick={c.actions ? (e) => e.stopPropagation() : undefined}>{c.render(r)}</td>)}</tr>)}</tbody>
        </table>
      </div>
      {mobileCards && (
        <ul className="adx-cardlist">
          {rows.map((r) => (
            <li key={rowKey(r)} className={"adx-card" + (onRowClick ? " adx-rowclick" : "")} {...click(r)}>
              <div className="adx-card-title">{title.render(r)}</div>
              <dl>{rest.map((c) => <div key={c.key}>{!c.hideLabel && <dt>{c.header}</dt>}<dd>{c.render(r)}</dd></div>)}</dl>
              {acts.length > 0 && <div className="adx-card-acts" onClick={(e) => e.stopPropagation()}>{acts.map((c) => <span key={c.key}>{c.render(r)}</span>)}</div>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
