import type { ReactNode } from "react";

/** The top of every admin screen: plain title, one sentence on what the screen is for, and a slot for the ONE primary action (right on desktop, under the text on phones).
 *  `hint` is an optional extra line in quieter type (for example what GST means). */
export function PageHeader({ title, description, hint, actions }: { title: string; description?: string; hint?: string; actions?: ReactNode }) {
  return (
    <header className="adx-phead">
      <div className="adx-phead-text">
        <h1 className="adx-title">{title}</h1>
        {description && <p className="adx-desc">{description}</p>}
        {hint && <p className="adx-hint">{hint}</p>}
      </div>
      {actions && <div className="adx-phead-actions">{actions}</div>}
    </header>
  );
}
