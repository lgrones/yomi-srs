import { Pencil, Plus } from "lucide-react";
import { useState, type KeyboardEvent } from "react";
import type { NoteKind, Subject } from "../shared/types.ts";
import { api } from "./api.ts";

const LABEL: Record<NoteKind, string> = { meaning: "Meaning Note", reading: "Reading Note" };

/** WaniKani-style note: read it in item info, click to edit. Ctrl+Enter saves, Escape cancels. */
export function Note({ subject, kind }: { subject: Subject; kind: NoteKind }) {
  const [saved, setSaved] = useState(subject.notes[kind]);
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (draft === null) return;
    setSaving(true);
    setError(null);
    try {
      await api.saveNote(subject.id, kind, draft);
      setSaved(draft.trim() || null);
      setDraft(null);
    } catch {
      setError("Couldn't save the note. Is the server running?");
    } finally {
      setSaving(false);
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Keep quiz and lesson shortcuts (Enter, F, Backspace, +, -) away from the text.
    event.stopPropagation();
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) void save();
    else if (event.key === "Escape") setDraft(null);
  }

  if (draft !== null) {
    return (
      <div className="note editing">
        <label className="note-label" htmlFor={`note-${subject.id}-${kind}`}>
          {LABEL[kind]}
        </label>
        <textarea
          id={`note-${subject.id}-${kind}`}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          rows={Math.max(2, draft.split("\n").length)}
          placeholder={kind === "meaning" ? "Where it comes from, how you remember it…" : "Why it's read this way…"}
          autoFocus
        />
        <div className="note-actions">
          {error && <span className="note-error">{error}</span>}
          <button type="button" className="link" onClick={() => setDraft(null)}>
            Cancel
          </button>
          <button type="button" className="primary" onClick={() => void save()} disabled={saving}>
            Save <kbd>Ctrl ↵</kbd>
          </button>
        </div>
      </div>
    );
  }

  if (!saved) {
    return (
      <button type="button" className="link note-add" onClick={() => setDraft("")}>
        <Plus size={14} aria-hidden /> {LABEL[kind]}
      </button>
    );
  }

  return (
    <div className="note">
      <div className="note-head">
        <span className="note-label">{LABEL[kind]}</span>
        <button type="button" className="link" onClick={() => setDraft(saved)} aria-label={`Edit ${LABEL[kind].toLowerCase()}`}>
          <Pencil size={14} aria-hidden />
        </button>
      </div>
      <p className="note-text">{saved}</p>
    </div>
  );
}
