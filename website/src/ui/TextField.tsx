import { useId, useState, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";
import "./controls.css";
import "./tokens.css";

export type TextFieldProps = { label: string; multiline?: boolean; rows?: number; error?: string; hint?: string; fieldClass?: string } & Omit<InputHTMLAttributes<HTMLInputElement>, "className">;

/**
 * Labelled text input or textarea. The label is always visible (never a placeholder), the error sits under the field and is announced.
 * The canvas for this component is at tempo/designs/design-system/forms/index.canvas.tsx.
 * If you adjust this component in any way, ensure the canvas and its asset declaration stay consistent.
 */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export function TextField({ label, multiline, rows, error: given, hint, fieldClass, id, onBlur, onChange, ...rest }: TextFieldProps) {
  const auto = useId(), fid = id ?? auto, eid = `${fid}-e`;
  // Email fields flag a bad address the moment you leave the field, then clear as soon as it is fixed.
  const [own, setOwn] = useState("");
  const check = (v: string) => (rest.type === "email" && v.trim() && !EMAIL.test(v.trim()) ? "That email looks incomplete. Check the part after the @." : "");
  const error = given ?? own;
  const common = { id: fid, "aria-invalid": error ? true : undefined, "aria-describedby": error ? eid : undefined };
  return (
    <div className={`cx-f${fieldClass ? " " + fieldClass : ""}`}>
      <label htmlFor={fid}>{label}</label>
      {multiline ? <textarea {...common} rows={rows} value={rest.value as string | undefined} defaultValue={rest.defaultValue as string | undefined} placeholder={rest.placeholder} required={rest.required} maxLength={rest.maxLength} autoComplete={rest.autoComplete} onChange={onChange as unknown as TextareaHTMLAttributes<HTMLTextAreaElement>["onChange"]} /> : <input {...common} {...rest}
        onBlur={(e) => { setOwn(check(e.target.value)); onBlur?.(e); }}
        onChange={(e) => { if (own) setOwn(check(e.target.value)); onChange?.(e); }} />}
      {hint && !error && <small className="cx-hint">{hint}</small>}
      {error && <small id={eid} role="alert" className="cx-err">{error}</small>}
    </div>
  );
}
