import { cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from "react";

/** A titled group of fields (like "Delivery" or "Pricing"). `columns` sets how many fields sit side by side on wide screens; phones always stack. */
export function FormSection({ title, description, columns = 1, children }: { title?: string; description?: string; columns?: 1 | 2 | 3; children: ReactNode }) {
  return (
    <section className="adx-fsec">
      {(title || description) && <div className="adx-fsec-head">{title && <h2>{title}</h2>}{description && <p>{description}</p>}</div>}
      <div className={"adx-fsec-body c" + columns}>{children}</div>
    </section>
  );
}

/** Label + control + hint + error. Pass ONE control as the child (input, select, textarea, or any element that takes id / aria-describedby / aria-invalid).
 *  The label, hint and error are wired to it for screen readers; controls inside a Field are 40px tall. Errors say what to do, not just what is wrong. */
export function Field({ label, hint, error, required, children }: { label: string; hint?: string; error?: string; required?: boolean; children: ReactNode }) {
  const id = useId(), hid = id + "-h", eid = id + "-e";
  const described = [hint ? hid : "", error ? eid : ""].filter(Boolean).join(" ") || undefined;
  const control = isValidElement(children) ? cloneElement(children as ReactElement<Record<string, unknown>>, { id, "aria-describedby": described, "aria-invalid": error ? true : undefined }) : children;
  return (
    <div className={"adx-field" + (error ? " has-error" : "")}>
      <label htmlFor={id}>{label}{required && <span className="adx-req"> (required)</span>}</label>
      {control}
      {hint && <p className="adx-field-hint" id={hid}>{hint}</p>}
      {error && <p className="adx-field-err" id={eid} role="alert">{error}</p>}
    </div>
  );
}
