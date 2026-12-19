"use client";
import { useEffect, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { CircleCheck, CircleDot } from "lucide-react";

/** Warns before leaving the page (refresh, close tab) while there are unsaved edits. */
export function useUnsavedGuard(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    addEventListener("beforeunload", h);
    return () => removeEventListener("beforeunload", h);
  }, [dirty]);
}

/** The ONE save bar of a settings screen. Sticks to the bottom, says whether anything is unsaved, and says what happens after saving.
 *  `problems` is a plain sentence about what to fix first; while it is set the Save button is held back. `hideWhenClean` is for screens where saving is rare. */
export function SaveBar({ dirty, busy, canEdit = true, problems, onSave, onDiscard, saveLabel = "Save changes", note, hideWhenClean, readOnlyNote }: { dirty: boolean; busy?: boolean; canEdit?: boolean; problems?: string; onSave: () => void; onDiscard?: () => void; saveLabel?: string; note?: ReactNode; hideWhenClean?: boolean; readOnlyNote?: string }) {
  useUnsavedGuard(dirty);
  if (hideWhenClean && !dirty && !busy) return null;
  const blocked = !!problems;
  return (
    <div className={"adx-savebar" + (dirty ? " dirty" : "")} role="region" aria-label="Save">
      <p className="adx-savebar-msg" role="status">
        {dirty ? <CircleDot size={16} aria-hidden="true" /> : <CircleCheck size={16} aria-hidden="true" />}
        <span>
          <b>{!canEdit ? "Read only" : blocked ? "Fix this before saving" : dirty ? "You have unsaved changes" : "All changes saved"}</b>
          <small>{!canEdit ? readOnlyNote ?? "The database is not connected, so nothing can be saved yet." : blocked ? problems : note}</small>
        </span>
      </p>
      <div className="adx-savebar-acts">
        {onDiscard && dirty && <Button type="button" variant="outline" onClick={onDiscard} disabled={busy}>Discard</Button>}
        <Button type="button" onClick={onSave} disabled={busy || !canEdit || !dirty || blocked}>{busy ? "Saving…" : saveLabel}</Button>
      </div>
    </div>
  );
}
