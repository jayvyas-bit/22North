/*
 * Admin UI primitives (Phase 1). Import from "./ui" (or "../ui" from a sub-folder). All are styled by `.adx-*` classes in admin-skin.css, so they look
 * right inside the legacy `.ad` wrapper too. Colours, radii and spacing come from tokens; do not add hex values.
 *
 *   PageHeader   title + one-line description + primary action slot. The SHELL already renders one for every screen, so a screen
 *                only adds its own for a sub-view (a product's edit page, say). Do not repeat the screen title in the body.
 *   Segmented    switch between sibling views of one task family. The shell shows it for sections with several screens.
 *   FilterBar    search + chips (with counts) + right slot (Export, date range). Replaces hand-rolled .ad-chips / .ad-tools rows.
 *   DataTable    columns[] + rows. Sticky header, `num` columns right-aligned, onRowClick with Tab/Enter, loading skeleton, `empty` slot,
 *                `mobileCards` for tables that have action columns (mark an action column with `actions: true`, the card title with `primary: true`).
 *   EmptyState   icon, title, hint, action. Use for every empty list. Say what happens next, offer the one action that fills it.
 *   StatCard     label, value, optional delta/hint. Put them in a `<div className="adx-stats">`.
 *   StatusPill   icon + words, tone ok/warn/bad/info/neutral. Never colour only. InlineStatus is the sentence-sized version.
 *   FormSection  titled group of fields, 1-3 columns, stacks on phones.
 *   Field        label + control + hint + error, wired for screen readers; controls inside are 40px.
 *   SidePanel    slide-in detail/edit panel: fixed header, scrolling body, sticky footer for the primary action bar.
 *   useConfirm / ConfirmButton   the project's confirm pattern (the browser confirm box). `if (!ask("Delete X?")) return;`
 *   Skeletons    SkeletonRows, SkeletonStats, SkeletonBar: fixed-size placeholders shaped like the content, so nothing shifts.
 *
 * Plain-words rule: labels say what a person wants to do ("Send reminder"), not how the system works.
 * Toasts: use the `say(text, bad?)` prop the shell passes to every screen. Success text names what happened ("Coupon saved."); errors say what to do next.
 * Deep links: the shell's `go(tab, { q, filter })` opens a screen with a search or filter. Orders reads `initialFilter` (a chip key such as "cod_confirm").
 */
export { PageHeader } from "./PageHeader";
export { EmptyState } from "./EmptyState";
export { StatCard } from "./StatCard";
export { FilterBar, type Chip } from "./FilterBar";
export { DataTable, type Col } from "./DataTable";
export { SidePanel } from "./SidePanel";
export { useConfirm, ConfirmButton } from "./Confirm";
export { StatusPill, InlineStatus, type Tone } from "./Status";
export { FormSection, Field } from "./Form";
export { Segmented, type Seg } from "./Segmented";
export { SkeletonBar, SkeletonRows, SkeletonStats } from "./Skeletons";
