import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** What to show instead of a blank table or list. Say what is empty, say what happens next, and offer the one action that fills it. */
export function EmptyState({ icon: Icon, title, hint, action, compact }: { icon?: LucideIcon; title: string; hint?: string; action?: ReactNode; compact?: boolean }) {
  return (
    <div className={"adx-empty" + (compact ? " compact" : "")} role="status">
      {Icon && <span className="adx-empty-ic" aria-hidden="true"><Icon size={compact ? 18 : 22} strokeWidth={1.6} /></span>}
      <p className="adx-empty-title">{title}</p>
      {hint && <p className="adx-empty-hint">{hint}</p>}
      {action && <div className="adx-empty-action">{action}</div>}
    </div>
  );
}
