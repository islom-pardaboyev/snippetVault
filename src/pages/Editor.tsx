import { useEffect, useMemo, useRef, useState } from "react";
import { lazy, Suspense } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useSnippets } from "../hooks/snippets";
import { useImageActions, useSnippetImages } from "../hooks/images";
import { ImageGallery } from "../components/ImageGallery";
import { RichNoteEditor } from "../components/RichNote";
import { RunPanel } from "../components/RunPanel";
import { MAX_IMAGES, compressFiles, type Compressed } from "../lib/images";
import { dropNoteImage } from "../lib/note";
const CodeEditor = lazy(() => import("../components/CodeEditor"));
import { useToast } from "../hooks/ui";
import { Icon } from "../components/Icon";
import { Select } from "../components/Select";
import { useModal } from "../components/Modal";
import { LangIcon } from "../components/LangIcon";
import { NotFound } from "./NotFound";
import { LANGUAGES, detectLanguage, isPage, lineCount, newId, timeAgo } from "../lib/utils";
import { findSimilar } from "../lib/similar";
import type { Snippet } from "../lib/types";

const TITLE_MAX = 80;
const MAX_TAGS = 5;

export function Editor() {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const { get, loaded, save, saveVersion, snippets, groups: allGroups } = useSnippets();
  const nav = useNavigate();
  const toast = useToast();
  const { prompt, confirm } = useModal();
  const existing = id ? get(id) : undefined;
  const loc = useLocation();
  // quick-capture (paste) and Web Share Target both arrive with prefilled content
  const incoming = (loc.state as { code?: string } | null)?.code ?? sp.get("text") ?? sp.get("url") ?? "";
  const incomingTitle = sp.get("title") ?? "";

  const [form, setForm] = useState({ title: incomingTitle, language: (!id && incoming && detectLanguage(incoming)) || "JavaScript", tags: [] as string[], group: sp.get("group") ?? "", description: "", notes: "", code: id ? "" : incoming });
  const [hydrated, setHydrated] = useState(!id);
  const [touchedLang, setTouchedLang] = useState(!!id);
  const [detected, setDetected] = useState<string | null>(null);
  const [dup, setDup] = useState<{ id: string; title: string; score: number; when: string } | null>(null);

  // images: staged locally, written when the snippet is saved (so Cancel discards them)
  const [newId_] = useState(newId);
  const sid = existing?.id ?? id ?? newId_;
  const { images: saved } = useSnippetImages(existing ? existing.id : null);
  const { add: addImage, remove: removeImage } = useImageActions();
  const [staged, setStaged] = useState<(Compressed & { id: string })[]>([]);
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const shown = [
    ...saved.filter((i) => !gone.has(i.id)),
    ...staged.map((i) => ({ id: i.id, data: i.data, w: i.w, h: i.h })),
  ];
  /** Live count for the cap check — an async add must not read a stale `shown`. */
  const count = useRef(shown.length);
  count.current = shown.length;

  /** Stage files for the gallery; returns the new image ids (empty when the cap is hit). */
  const addFiles = async (files: File[]) => {
    if (!files.length) return [];
    setBusy(true);
    const { ok, error } = await compressFiles(files, MAX_IMAGES - count.current);
    const added = ok.map((c) => ({ ...c, id: newId() }));
    setStaged((l) => [...l, ...added]);
    setBusy(false);
    if (error) toast(error, { kind: "warning" });
    return added.map((a) => a.id);
  };
  const removeImg = (imgId: string) => {
    if (staged.some((s) => s.id === imgId)) setStaged((l) => l.filter((s) => s.id !== imgId));
    else setGone((g) => new Set(g).add(imgId));
    // If the note shows this picture, drop the reference with the picture itself.
    const stripped = dropNoteImage(form.notes, imgId);
    if (stripped !== form.notes) set("notes", stripped);
  };

  // paste a screenshot straight into the editor page
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files ?? [])].filter((f) => f.type.startsWith("image/"));
      if (!files.length) return;
      e.preventDefault();
      void addFiles(files);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  });

  // hydrate once the snippet arrives (snapshots must not wipe in-progress typing)
  useEffect(() => {
    if (id && existing && !hydrated) {
      setForm({ title: existing.title, language: existing.language, tags: existing.tags, group: existing.group ?? "", description: existing.description, notes: existing.notes ?? "", code: existing.code });
      setHydrated(true);
    }
  }, [id, existing, hydrated]);

  const allTags = useMemo(() => [...new Set(snippets.flatMap((s) => s.tags))].sort(), [snippets]);
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));
  /** A page is a snippet whose content is rich text — the code editor steps aside for it. */
  const page = isPage(form.language);
  // The menu still lists a language a snippet already had, even one no longer offered (e.g. "Other"),
  // so opening an old snippet never shows a blank picker.
  const langOptions = useMemo(() => {
    const base = LANGUAGES.map((l) => ({ value: l as string, label: l as string, icon: <LangIcon lang={l} size={14} /> }));
    if ((LANGUAGES as readonly string[]).includes(form.language)) return base;
    return [{ value: form.language, label: form.language, icon: <LangIcon lang={form.language} size={14} /> }, ...base];
  }, [form.language]);

  const onCode = (v: string) => {
    set("code", v);
    if (!touchedLang) {
      const d = detectLanguage(v);
      if (d && d !== form.language) { set("language", d); setDetected(d); }
    }
  };

  const [touched, setTouched] = useState({ title: false, code: false });
  const [submitted, setSubmitted] = useState(0);
  const [tagDraft, setTagDraft] = useState("");
  const [tagErr, setTagErr] = useState("");
  const fieldErr = {
    title: !form.title.trim() ? "Give your snippet a title so you can find it later." : form.title.trim().length > TITLE_MAX ? `Keep the title under ${TITLE_MAX} characters.` : "",
    code: !page && !form.code.trim() ? "Paste some code — this is the part you'll copy." : "",
  };
  const showErr = (k: "title" | "code") => ((touched[k] || submitted > 0) && fieldErr[k]) || "";
  const errCount = submitted > 0 ? Object.values(fieldErr).filter(Boolean).length : 0;
  const addTag = () => {
    const v = tagDraft.trim().toLowerCase().replace(/^#/, "").replace(/\s+/g, "-").replace(/,+$/, "");
    if (!v) return;
    if (form.tags.includes(v)) { setTagErr(`#${v} is already added.`); return; }
    if (form.tags.length >= MAX_TAGS) { setTagErr(`Up to ${MAX_TAGS} tags — remove one to add another.`); return; }
    set("tags", [...form.tags, v]); setTagDraft(""); setTagErr("");
  };

  const submit = async () => {
    if (fieldErr.title || fieldErr.code) { setSubmitted((n) => n + 1); return; }
    // warn when this looks like code you already saved (skipped for trivial edits and pages)
    if (!page && form.code.trim() && (!existing || existing.code !== form.code)) {
      const [match] = findSimilar(form.code, snippets, { excludeId: existing?.id, limit: 1 });
      if (match) {
        setDup({ id: match.snippet.id, title: match.snippet.title, score: match.score, when: match.snippet.updated_at });
        const ok = await confirm({
          title: "Possible duplicate",
          description: `You already saved “${match.snippet.title}” — ${Math.round(match.score * 100)}% similar, updated ${timeAgo(match.snippet.updated_at)}. Save another copy anyway?`,
          confirmLabel: "Save anyway", icon: "copy",
        });
        if (!ok) return;
      }
    }
    setDup(null);
    const now = new Date().toISOString();
    const s: Snippet = existing
      ? { ...existing, title: form.title.trim(), language: form.language, tags: form.tags, group: form.group.trim(), description: form.description.trim(), notes: form.notes.trim(), code: form.code, updated_at: now }
      : { id: sid, title: form.title.trim(), language: form.language, tags: form.tags, group: form.group.trim(), description: form.description.trim(), notes: form.notes.trim(), code: form.code, favorite: false, created_at: now, updated_at: now };
    s.image_count = shown.length;
    // Snapshot the previous state before overwriting it. For a page the content is in `notes`,
    // so a change there is a real change worth keeping in history; for code it stays as before.
    if (existing && (existing.code !== s.code || existing.title !== s.title || existing.description !== s.description
      || existing.language !== s.language || (page && existing.notes !== s.notes))) saveVersion(existing);
    save(s);
    staged.forEach((i) => addImage(sid, i, i.id));
    gone.forEach((g) => removeImage(sid, g));
    toast(existing ? "Changes saved" : "Snippet created", { desc: "It's synced and ready to copy." });
    nav(`/s/${s.id}`, { replace: true });
  };

  // Keep the latest `submit` reachable from the (stable) key listener without re-registering it
  // on every keystroke. Registering once with [] is only correct because the handler reads the
  // ref, so it always calls the current `submit`.
  const submitRef = useRef(submit);
  submitRef.current = submit;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") { e.preventDefault(); submitRef.current(); }
      // Escape leaves the editor — but not while a dialog (duplicate warning, prompt) is up:
      // that Escape belongs to the dialog, and navigating away would drop the snippet.
      else if (e.key === "Escape" && !document.querySelector("dialog[open]")) nav(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [nav]);

  if (id && !existing) {
    if (!loaded) return <div className="skeleton mx-auto h-72 max-w-[880px] rounded-card" />;
    return <NotFound what="snippet" />;
  }

  const label = "text-[13px] font-medium";
  const opt = <span className="font-normal text-faint">(optional)</span>;
  const req = <span className="text-accent">*</span>;

  return (
    <div className="anim-rise mx-auto flex max-w-[880px] flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-[200px] flex-1">
          <h1 className="text-[28px] font-bold tracking-[-0.04em]">{existing ? "Edit snippet" : "New snippet"}</h1>
          <p className="mt-1 text-[13.5px] text-muted">Fields marked {req} are required. Press <span className="rounded-[5px] border border-line-strong px-1.5 font-mono text-[11.5px]">Tab</span> in the code box to indent.</p>
        </div>
        <button className="btn" onClick={() => nav(-1)}>Cancel</button>
        <button className="btn btn-primary" onClick={submit}><Icon name="check" size={16} />{existing ? "Save changes" : "Save snippet"}</button>
      </div>

      {errCount > 0 && (
        <div key={submitted} role="alert" className="anim-shake flex items-center gap-2.5 rounded-xl border border-danger bg-danger-soft px-3.5 py-3">
          <Icon name="alert" size={17} className="text-danger" />
          <span className="text-[13.5px]"><strong className="font-semibold">{errCount} field{errCount === 1 ? " needs" : "s need"} your attention.</strong> <span className="text-muted">They're highlighted below.</span></span>
        </div>
      )}

      {dup && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border border-warn bg-warn-soft px-3.5 py-3 text-[13.5px]">
          <Icon name="warning" size={17} className="text-warn" />
          <span className="min-w-0 flex-1">
            <strong className="font-semibold">Possible duplicate.</strong> <span className="text-muted">Looks like “{dup.title}” ({Math.round(dup.score * 100)}% similar, {timeAgo(dup.when)}).</span>
          </span>
          <button className="link-btn" onClick={() => nav(`/s/${dup.id}`)}>Open it</button>
          <button className="font-semibold text-muted hover:text-ink" onClick={() => setDup(null)}>Dismiss</button>
        </div>
      )}

      <div className="flex flex-col gap-[18px] rounded-2xl border border-line bg-surface p-[22px]">
        <label className="flex flex-col gap-1.5">
          <span className={`flex justify-between ${label}`}><span>Title {req}</span>
            <span className={`font-mono text-[11.5px] ${form.title.length > TITLE_MAX ? "text-danger-text" : "text-faint"}`}>{form.title.length}/{TITLE_MAX}</span></span>
          <input autoFocus={!existing} className={`field text-[15px] ${showErr("title") ? "field-error" : ""}`} value={form.title}
            onChange={(e) => set("title", e.target.value)} onBlur={() => form.title && setTouched((t) => ({ ...t, title: true }))}
            placeholder="e.g. Debounce hook for search inputs" maxLength={200} aria-invalid={!!showErr("title")} />
          {showErr("title") ? <FieldMsg err>{showErr("title")}</FieldMsg>
            : (touched.title || submitted > 0) && <FieldMsg>Looks good</FieldMsg>}
        </label>

        <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(200px,1fr))]">
          <div className="flex flex-col gap-1.5">
            <span className={label}>Language {detected && <span className="font-normal text-accent">· detected</span>}</span>
            <Select ariaLabel="Language" value={form.language} buttonClass="!h-[42px] !bg-field"
              onChange={(v) => { set("language", v); setTouchedLang(true); setDetected(null); }}
              options={langOptions} />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className={label}>Collection {opt}</span>
            <Select ariaLabel="Collection" value={form.group && !allGroups.includes(form.group) ? "__custom" : form.group} buttonClass="!h-[42px] !bg-field"
              prefix={<Icon name="folder" size={15} className="text-muted" />}
              onChange={async (v) => {
                if (v === "__custom") return;
                if (v === "__new") {
                  const n = await prompt({ title: "New collection", label: "Name", placeholder: "e.g. React patterns", confirmLabel: "Use this collection", icon: "folderPlus" });
                  if (n) set("group", n);
                  return;
                }
                set("group", v);
              }}
              options={[
                { value: "", label: "No collection" },
                ...allGroups.map((g) => ({ value: g, label: g })),
                ...(form.group && !allGroups.includes(form.group) ? [{ value: "__custom", label: `${form.group} (new)` }] : []),
                { value: "__new", label: "+ New collection…" },
              ]} />
          </div>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className={label}>Description {opt}</span>
          <textarea className="field resize-y" rows={2} value={form.description} onChange={(e) => set("description", e.target.value)}
            placeholder="What does it do? When would you reach for it?" />
        </label>

        <div className="flex flex-col gap-1.5">
          <span className={label}>Tags <span className="font-normal text-faint">— press Enter to add, up to {MAX_TAGS}</span></span>
          <div className={`flex min-h-[42px] flex-wrap items-center gap-1.5 rounded-[10px] border bg-field px-2 py-1.5 transition-[border-color,box-shadow] focus-within:border-accent focus-within:shadow-[0_0_0_3px_var(--accent-ring)] ${tagErr ? "border-warn" : "border-line-strong"}`}>
            {form.tags.map((t) => (
              <span key={t} className="anim-scale flex h-[26px] items-center gap-1 rounded-[7px] bg-accent-soft pl-[9px] pr-1 text-[12.5px] font-medium">
                #{t}
                <button type="button" aria-label={`Remove tag ${t}`} onClick={() => { set("tags", form.tags.filter((x) => x !== t)); setTagErr(""); }}
                  className="grid size-[18px] place-items-center rounded text-muted hover:bg-surface-3 hover:text-ink"><Icon name="x" size={11} /></button>
              </span>
            ))}
            <input value={tagDraft} list="tag-list" onChange={(e) => { setTagDraft(e.target.value); if (tagErr) setTagErr(""); }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTag(); }
                else if (e.key === "Backspace" && !tagDraft && form.tags.length) set("tags", form.tags.slice(0, -1));
              }}
              onBlur={() => tagDraft.trim() && addTag()}
              placeholder={form.tags.length ? "Add another…" : "e.g. react, hooks"}
              className="h-7 min-w-[120px] flex-1 border-0 bg-transparent text-ink outline-none placeholder:text-faint" />
            <datalist id="tag-list">{allTags.filter((t) => !form.tags.includes(t)).map((t) => <option key={t} value={t} />)}</datalist>
          </div>
          {tagErr && <span className="anim-fade flex items-center gap-1.5 text-[12.5px] text-warn"><Icon name="warning" size={13} />{tagErr}</span>}
        </div>

        {page ? (
          <div className="flex flex-col gap-1.5" onKeyDown={(e) => { if (e.key === "Escape") e.stopPropagation(); }}>
            <span className={label}>Page <span className="font-normal text-faint">— rich text, this is the whole snippet</span></span>
            <RichNoteEditor page value={form.notes} onChange={(html) => set("notes", html)} defaultLang={form.language}
              images={shown} onAddImage={async (f) => (await addFiles([f]))[0] ?? null} />
          </div>
        ) : (
          <div className="flex flex-col gap-1.5" onBlur={() => form.code && setTouched((t) => ({ ...t, code: true }))}>
            <span className={`flex justify-between ${label}`}><span>Code {req}</span>
              <span className="font-mono text-[11.5px] text-faint">{lineCount(form.code)} lines</span></span>
            <div className={`overflow-hidden rounded-xl border transition-[border-color,box-shadow] focus-within:border-accent focus-within:shadow-[0_0_0_3px_var(--accent-ring)] ${showErr("code") ? "border-danger" : "border-line-strong"}`}>
              <Suspense fallback={<div className="skeleton h-[340px]" />}>
                <CodeEditor value={form.code} onChange={onCode} language={form.language} onSubmit={submit} placeholder="Paste or type your code here…  Use {{name}} for template variables." />
              </Suspense>
            </div>
            {showErr("code") ? <FieldMsg err>{showErr("code")}</FieldMsg>
              : <span className="font-mono text-[11.5px] text-faint">Tab indents · ⌘↵ saves · {"{{var}}"} makes a template</span>}
          </div>
        )}
      </div>

      {!page && form.code.trim() && <RunPanel code={form.code} language={form.language} compact />}

      {!page && (
        <div className="flex flex-col gap-1.5 rounded-2xl border border-line bg-surface p-[22px]" onKeyDown={(e) => { if (e.key === "Escape") e.stopPropagation(); }}>
          <span className={label}>Private note {opt}</span>
          <RichNoteEditor value={form.notes} onChange={(html) => set("notes", html)} defaultLang={form.language}
            images={shown} onAddImage={async (f) => (await addFiles([f]))[0] ?? null} />
        </div>
      )}

      <div className="flex flex-col gap-2.5">
        <span className="label-caps flex items-center gap-1.5"><Icon name="image" size={13} className="text-accent" />Images<span className="text-muted">{shown.length}/{MAX_IMAGES}</span></span>
        <ImageGallery images={shown} busy={busy} onAdd={addFiles} onRemove={removeImg} />
      </div>

      <div className="flex items-center justify-end gap-2">
        <button className="btn" onClick={() => nav(-1)}>Cancel</button>
        <button className="btn btn-primary" onClick={submit}><Icon name="check" size={16} />{existing ? "Save changes" : "Save snippet"}</button>
      </div>
    </div>
  );
}

function FieldMsg({ err, children }: { err?: boolean; children: React.ReactNode }) {
  return (
    <span role={err ? "alert" : undefined} className={`anim-fade flex items-center gap-1.5 text-[12.5px] ${err ? "text-danger-text" : "text-ok"}`}>
      <Icon name={err ? "alert" : "ok"} size={13} />{children}
    </span>
  );
}
