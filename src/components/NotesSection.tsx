import { useState } from "react";
import { Icon } from "./Icon";
import { NoteView, RichNoteEditor, type NoteImageSource } from "./RichNote";
import { hasNoteText } from "../lib/note";
import type { Snippet } from "../lib/types";

/** A private, optional note on a snippet: an explanation the owner writes for themselves. */
export function NotesSection({ snippet, onSave, images, onAddImage }: {
  snippet: Snippet;
  onSave(s: Snippet): void;
  /** The snippet's images — a note can show them, by reference. */
  images?: NoteImageSource[];
  onAddImage?(file: File): Promise<string | null>;
}) {
  const [editing, setEditing] = useState(false);
  const [html, setHtml] = useState(snippet.notes ?? "");

  const start = () => { setHtml(snippet.notes ?? ""); setEditing(true); };
  const save = () => {
    onSave({ ...snippet, notes: html, updated_at: new Date().toISOString() });
    setEditing(false);
  };
  const has = hasNoteText(snippet.notes);

  return (
    <section className="flex flex-col gap-2.5 rounded-card border border-line bg-surface p-4">
      <span className="label-caps flex items-center gap-1.5">
        <Icon name="edit" size={13} />Private note
        {!editing && has && <button className="ml-auto text-[12px] font-semibold normal-case tracking-normal text-accent hover:text-accent-hover" onClick={start}>Edit</button>}
      </span>

      {editing ? (
        <div onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setEditing(false); } }}>
          <RichNoteEditor value={html} onChange={setHtml} defaultLang={snippet.language} images={images} onAddImage={onAddImage} autoFocus />
          <div className="mt-2 flex items-center justify-end gap-2">
            <span className="mr-auto text-[12.5px] text-faint">Only you can see this note.</span>
            <button type="button" className="btn btn-sm h-8" onClick={() => setEditing(false)}>Cancel</button>
            <button type="button" className="btn btn-primary btn-sm h-8" onClick={save}>Save note</button>
          </div>
        </div>
      ) : has ? (
        <div className="text-muted"><NoteView html={snippet.notes} images={images} /></div>
      ) : (
        <button onClick={start}
          className="flex items-center gap-2 rounded-[10px] border border-dashed border-line-strong px-3 py-2.5 text-left text-[13px] text-muted transition hover:border-accent hover:text-ink">
          <Icon name="plus" size={14} />Add a note — why this works, when to use it
        </button>
      )}
    </section>
  );
}
