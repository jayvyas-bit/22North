import { Search } from "lucide-react";
import type { ReactNode } from "react";

export type Chip = { key: string; label: string; count?: number };
/** Search box, filter chips and a right-hand slot (export button, date range...) in one wrapping row.
 *  Chips are toggle buttons (aria-pressed). Pass `chips` + `active` + `onChip`, and/or `search`. Hide a chip yourself by leaving it out of the array. */
export function FilterBar({ search, chips, active, onChip, right }: { search?: { value: string; onChange: (v: string) => void; placeholder?: string; label?: string }; chips?: Chip[]; active?: string; onChip?: (key: string) => void; right?: ReactNode }) {
  return (
    <div className="adx-filters">
      {(search || right) && (
        <div className="adx-filters-top">
          {search && (
            <label className="adx-search">
              <Search size={16} aria-hidden="true" />
              <input type="search" value={search.value} onChange={(e) => search.onChange(e.target.value)} placeholder={search.placeholder ?? "Search"} aria-label={search.label ?? search.placeholder ?? "Search"} />
            </label>
          )}
          {right && <div className="adx-filters-right">{right}</div>}
        </div>
      )}
      {chips && chips.length > 0 && (
        <div className="adx-chips" role="group" aria-label="Filter">
          {chips.map((c) => (
            <button key={c.key} type="button" className="adx-chip" aria-pressed={active === c.key} onClick={() => onChip?.(c.key)}>
              {c.label}{c.count !== undefined && <span className="adx-chip-n">{c.count}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
