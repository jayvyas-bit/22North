import { useId, type InputHTMLAttributes } from "react";
import "../site/page.css";
import "./tokens.css";

export type TextFieldProps = { label: string; multiline?: boolean; error?: string; hint?: string } & Omit<InputHTMLAttributes<HTMLInputElement>, "className">;

/**
 * Labelled text input or textarea. The label is always visible (never a placeholder), the error sits under the field and is announced.
 * The canvas for this component is at tempo/designs/design-system/forms/index.canvas.tsx.
 * If you adjust this component in any way, ensure the canvas and its asset declaration stay consistent.
 */
export function TextField({ label, multiline, error, hint, id, ...rest }: TextFieldProps) {
  const auto = useId(), fid = id ?? auto, eid = `${fid}-e`;
  const common = { id: fid, "aria-invalid": error ? true : undefined, "aria-describedby": error ? eid : undefined };
  return (
    <div className="cx-f">
      <label htmlFor={fid}>{label}</label>
      {multiline ? <textarea {...common} defaultValue={rest.defaultValue as string | undefined} placeholder={rest.placeholder} /> : <input {...common} {...rest} />}
      {hint && !error && <small style={{ opacity: .65 }}>{hint}</small>}
      {error && <small id={eid} role="alert" style={{ color: "#A8321E" }}>{error}</small>}
    </div>
  );
}
