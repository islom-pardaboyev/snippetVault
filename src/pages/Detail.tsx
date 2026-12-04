import { useEffect, useRef, useState } from "react";
import { HistoryDialog } from "../components/HistoryDialog";
import { useCopySnippet } from "../hooks/useCopy";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { useSnippets } from "../hooks/snippets";
import { useToast } from "../hooks/ui";
import { CodeBlock } from "../components/CodeBlock";
import { SnippetCard } from "../components/SnippetCard";
import { Icon } from "../components/Icon";
import { NotFound } from "./NotFound";
import { useModal } from "../components/Modal";
import { useVault } from "../hooks/vault";
import { useImageActions, useSnippetImages } from "../hooks/images";
import { ImageGallery } from "../components/ImageGallery";
import { NotesSection } from "../components/NotesSection";
import { NoteView } from "../components/RichNote";
import { ShareDialog } from "../components/ShareDialog";
import { CopyMenu } from "../components/CopyMenu";
import { RunPanel } from "../components/RunPanel";
import { isRunnable } from "../lib/runner";
import { MAX_IMAGES, compressFiles } from "../lib/images";
import { dropNoteImage, hasNoteText, noteText } from "../lib/note";
import { Select } from "../components/Select";
import { usePrefs, getPrefs as prefsSnapshot } from "../hooks/prefs";
import { downloadFile, isPage, langColor, lineCount, newId, snippetFilename, timeAgo } from "../lib/utils";

export function Detail() {
  const { id = "" } = useParams();
  const { get, loaded, snippets, save, remove, restore, groups: groupNames, addGroup, groupMeta, listVersions } = useSnippets();
  const [prefs] = usePrefs();
  const nav = useNavigate();
  const toast = useToast();
  const { prompt, confirm } = useModal();
  const { available: vaultAvailable, status: vaultStatus, items: vaultItems, moveIn } = useVault();
  const s = get(id);
  const page = isPage(s?.language ?? "");
  const [wrap, setWrap] = useState(() => prefsSnapshot().wrap);
  const [history, setHistory] = useState(false);
  const [share, setShare] = useState(false);
  const [moving, setMoving] = useState(false);
  const [versions, setVersions] = useState<number | null>(null);
  const sid = s?.id; const stamp = s?.updated_at;
  useEffect(() => {
    if (!sid) return;
    let live = true;
    listVersions(sid).then((v) => { if (live) setVersions(v.length); }, () => { if (live) setVersions(null); });
    return () => { live = false; };
  }, [sid, stamp, listVersions]);
  const copySnippet = useCopySnippet();
  const { images, loading: imagesLoading } = useSnippetImages(s ? s.id : null);
  const { add: addImage, remove: removeImage } = useImageActions();
  const [busy, setBusy] = useState(false);
  /** Live count for the cap check — an async add must not read a stale `images`. */
  const count = useRef(images.length);
  count.current = images.length;

  /** Add files to the snippet's gallery; returns the new image ids (empty when the cap is hit). */
  const addFiles = async (files: File[]) => {
    if (!s || !files.length) return [];
    setBusy(true);
    const { ok, error } = await compressFiles(files, MAX_IMAGES - count.current);
    const ids = ok.map(() => newId());
    ok.forEach((c, i) => addImage(s.id, c, ids[i]));
    if (ok.length) save({ ...s, image_count: count.current + ok.length });
    setBusy(false);
    if (error) toast(error, { kind: "warning" });
    return ids;
  };
  const removeImg = (imgId: string) => {
    if (!s) return;
    removeImage(s.id, imgId);
    // If the note shows this picture, drop the reference with the picture itself.
    save({ ...s, image_count: Math.max(0, images.length - 1), notes: dropNoteImage(s.notes, imgId) });
    toast("Image removed");
  };

  const del = async () => {
    if (!s) return;
    const id = s.id;
    if (prefs.confirmDelete && !await confirm({ title: `Move “${s.title}” to Trash?`, description: "It waits in the Trash for 30 days, so you can restore it if you change your mind.", confirmLabel: "Move to Trash", danger: true })) return;
    remove(id);
    nav("/", { replace: true });
    toast("Moved to Trash", { desc: "It stays there for 30 days.", action: { label: "Undo", run: () => restore(id) }, ms: 6000 });
  };

  const toVault = async () => {
    if (!s) return;
    if (!vaultAvailable) { toast("The Vault isn't available in demo mode", { kind: "warning", desc: "It needs a real account to encrypt your data." }); return; }
    if (vaultStatus !== "unlocked") { toast("Unlock your Vault first", { kind: "info" }); nav("/vault"); return; }
    const ok = await confirm({ title: "Move to the Vault?", description: "This snippet and its images are encrypted and removed from your normal library. You can move it back out later.", confirmLabel: "Move to Vault", icon: "shield" });
    if (!ok) return;
    setMoving(true);
    try { await moveIn(s); toast("Moved to the Vault", { desc: "It's encrypted on this device." }); nav("/vault"); }
    catch { toast("Couldn't move it to the Vault", { kind: "error" }); setMoving(false); }
  };

  // Keep the latest values for global shortcuts.
  const shortcuts = useRef({ s, copy: copySnippet, save });
  shortcuts.current = { s, copy: copySnippet, save };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const { s: snip, copy, save: persist } = shortcuts.current;
      if (!snip) return;
      const t = e.target as HTMLElement;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === "c") copy(snip);
      else if (k === "e") nav(`/s/${snip.id}/edit`);
      else if (k === "f") persist({ ...snip, favorite: !snip.favorite });
      else if (k === "r" && isRunnable(snip.language)) window.dispatchEvent(new Event("sv:run"));
      else if (k === "escape" && !document.querySelector("dialog[open]")) nav(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [nav]);

  if (moving) return <div className="skeleton mx-auto h-72 max-w-[1240px] rounded-card" />;
  if (!s) {
    if (!loaded) return <div className="skeleton mx-auto h-72 max-w-[1240px] rounded-card" />;
    if (vaultItems.some((i) => i.id === id)) {
      if (vaultStatus === "unlocked") return <Navigate to={`/vault/${id}`} replace />;
      return (
        <div className="anim-rise mx-auto flex max-w-[560px] flex-col items-center gap-2.5 rounded-[20px] border-[1.5px] border-dashed border-line-strong bg-surface px-5 py-14 text-center">
          <span className="mb-2 grid size-14 place-items-center rounded-2xl bg-accent-soft text-accent"><Icon name="lock" size={26} /></span>
          <h1 className="text-[21px] font-bold tracking-[-0.03em]">This snippet is in your Vault</h1>
          <p className="mb-3 text-muted">Unlock the Vault to open it.</p>
          <button className="btn btn-primary h-10" onClick={() => nav("/vault")}><Icon name="key" size={16} /> Open the Vault</button>
        </div>
      );
    }
    return <NotFound what="snippet" />;
  }

  const related = snippets
    .filter((x) => x.id !== s.id && (x.language === s.language || x.tags.some((t) => s.tags.includes(t))))
    .slice(0, 3);

  const tagEditor = (
    <div className="flex flex-col gap-2.5 rounded-card border border-line bg-surface p-4">
      <span className="label-caps flex items-center gap-1.5"><Icon name="file" size={13} />Tags</span>
      {s.tags.length ? (
        <div className="flex flex-wrap gap-1.5">
          {s.tags.map((t) => <Link key={t} to={`/tag/${encodeURIComponent(t)}`} className="tag-pill">#{t}</Link>)}
        </div>
      ) : (
        <button onClick={() => nav(`/s/${s.id}/edit`)} className="flex items-center gap-2 rounded-[10px] border border-dashed border-line-strong px-3 py-2.5 text-left text-[13px] text-muted transition hover:border-accent hover:text-ink">
          <Icon name="plus" size={14} />Add tags so it's easier to find
        </button>
      )}
    </div>
  );

  return (
    <div className="anim-rise mx-auto flex max-w-[960px] flex-col gap-5">
      <button onClick={() => nav("/")} className="flex items-center gap-1.5 self-start py-1 text-[13.5px] font-medium text-muted transition hover:text-ink">
        <Icon name="arrowLeft" size={15} /> Back to library
      </button>

      <div className="flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center gap-2 text-[13px]">
          <Link to={`/lang/${encodeURIComponent(s.language)}`} className="flex h-[26px] items-center gap-[7px] rounded-full border border-line bg-surface px-2.5 font-medium hover:border-line-strong">
            <span className="size-2 rounded-full" style={{ background: langColor(s.language) }} />{s.language}
          </Link>
          <Select ariaLabel="Collection" value={s.group ?? ""} className="w-auto" buttonClass="!h-[26px] !rounded-full !px-2.5 !text-[13px] !border-line"
            prefix={<Icon name="folder" size={13} className="text-muted" style={s.group && groupMeta[s.group]?.color ? { color: groupMeta[s.group]?.color } : undefined} />}
            options={[
              { value: "", label: "No collection" },
              ...groupNames.map((g) => ({ value: g, label: g })),
              { value: "__new", label: "+ New collection…" },
            ]}
            onChange={async (v) => {
              let g = v;
              if (v === "__new") {
                const n = await prompt({ title: "New collection", label: "Name", placeholder: "e.g. React patterns", confirmLabel: "Create & move", icon: "folderPlus" });
                if (!n) return;
                addGroup(n); g = n;
              }
              save({ ...s, group: g, updated_at: new Date().toISOString() });
              toast(g ? `Moved to ${g}` : "Removed from collection");
            }} />
          <span className="text-faint">Updated {timeAgo(s.updated_at)}{!page && ` · ${lineCount(s.code)} lines`}</span>
        </div>
        <h1 className="text-[32px] font-bold leading-[1.15] tracking-[-0.04em]">{s.title}</h1>
        {s.description && <p className="max-w-[70ch] text-[15px] text-muted [text-wrap:pretty]">{s.description}</p>}
      </div>

      <div className="flex flex-wrap gap-2">
        <CopyMenu snippet={s} onRawCopy={() => copySnippet(s)} />
        <button className="btn" onClick={() => nav(`/s/${s.id}/edit`)}><Icon name="edit" size={15} />Edit</button>
        <button className="btn" onClick={() => save({ ...s, favorite: !s.favorite })}>
          <Icon name="star" size={15} fill={s.favorite} className={s.favorite ? "text-star" : ""} />{s.favorite ? "Favorited" : "Favorite"}
        </button>
        <button className="btn" onClick={() => setShare(true)}><Icon name="link" size={15} />Share link{s.share_token && <span className="size-[7px] rounded-full bg-ok" />}</button>
        {vaultAvailable && <button className="btn" title="Encrypt and move to the Vault" onClick={toVault}><Icon name="shield" size={15} />Move to Vault</button>}
        <button className="btn btn-icon" aria-label="Version history" title="Version history" onClick={() => setHistory(true)}><Icon name="history" size={16} /></button>
        <button className="btn btn-icon" aria-label="Duplicate" title="Duplicate"
          onClick={() => { const n = { ...s, id: newId(), title: s.title + " (copy)", favorite: false, share_token: undefined, created_at: new Date().toISOString(), updated_at: new Date().toISOString() }; save(n); nav(`/s/${n.id}`); toast("Duplicated", { desc: `“${n.title}” is ready to edit.` }); }}>
          <Icon name="duplicate" size={16} />
        </button>
        <button className="btn btn-danger ml-auto" onClick={del}><Icon name="trash" size={15} />Delete</button>
      </div>

      {page ? (
        hasNoteText(s.notes) ? (
          <article className="rounded-card border border-line bg-surface px-5 py-6 sm:px-8 sm:py-8">
            <NoteView html={s.notes} images={images} className="note-page" />
          </article>
        ) : (
          <button className="w-full rounded-card border-[1.5px] border-dashed border-line-strong px-5 py-10 text-[14px] text-muted transition hover:border-accent hover:text-ink" onClick={() => nav(`/s/${s.id}/edit`)}>
            <Icon name="edit" size={16} className="mr-1.5 inline align-[-2px]" /> This page is empty — add some content
          </button>
        )
      ) : (
        <>
          <CodeBlock code={s.code} lang={s.language} wrap={wrap} title={snippetFilename(s)}
            actions={<>
              <button className={`flex h-7 items-center gap-[5px] rounded-[7px] px-[9px] text-[12.5px] text-muted transition hover:text-ink ${wrap ? "bg-surface-2" : ""}`}
                title="Wrap long lines" aria-pressed={wrap} onClick={() => setWrap((w) => !w)}><Icon name="wrap" size={14} />Wrap</button>
              <button className="flex h-7 items-center gap-[5px] rounded-[7px] px-[9px] text-[12.5px] text-muted transition hover:bg-surface-2 hover:text-ink"
                title="Copy code" onClick={() => copySnippet(s)}><Icon name="copy" size={14} />Copy</button>
              <button className="grid size-7 place-items-center rounded-[7px] text-muted transition hover:bg-surface-2 hover:text-ink"
                title="Download file" aria-label="Download file" onClick={() => downloadFile(snippetFilename(s), s.code)}><Icon name="download" size={14} /></button>
            </>}
          />
          {isRunnable(s.language) && <RunPanel code={s.code} language={s.language} />}
        </>
      )}

      <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(260px,1fr))]">
        {!page && <NotesSection snippet={s} onSave={save} images={images} onAddImage={async (file) => (await addFiles([file]))[0] ?? null} />}
        {tagEditor}
      </div>

      <div className="flex flex-col gap-2.5">
        <span className="label-caps flex items-center gap-1.5"><Icon name="image" size={13} className="text-accent" />Images<span className="text-muted">{images.length}/{MAX_IMAGES}</span></span>
        <ImageGallery images={images} busy={busy || (imagesLoading && images.length === 0 && (s.image_count ?? 0) > 0)} onAdd={addFiles} onRemove={removeImg} />
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[
          page ? [String(noteText(s.notes).trim().split(/\s+/).filter(Boolean).length), "Words"] : [String(lineCount(s.code)), "Lines"],
          page ? [String(noteText(s.notes).length), "Characters"] : [String(s.code.length), "Characters"],
          [new Date(s.created_at).toLocaleDateString(undefined, { dateStyle: "medium" }), "Created"],
          [versions === null ? "–" : String(versions + 1), "Versions"],
        ].map(([v, l]) => (
          <div key={l} className="rounded-xl border border-line bg-surface px-3.5 py-3">
            <div className="text-[12.5px] font-semibold text-muted">{l}</div>
            <div className="font-mono text-[18px] font-semibold tabular-nums">{v}</div>
          </div>
        ))}
      </div>

      {related.length > 0 && (
        <div className="flex flex-col gap-3">
          <h2 className="label-caps">Related</h2>
          <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(300px,100%),1fr))]">
            {related.map((r, i) => <SnippetCard key={r.id} s={r} index={i} />)}
          </div>
        </div>
      )}
      <HistoryDialog snippet={s} open={history} onClose={() => setHistory(false)} />
      <ShareDialog open={share} onClose={() => setShare(false)} kind="snippet" title={s.title}
        snippets={[s]} token={s.share_token} onToken={(t) => save({ ...s, share_token: t })} />
    </div>
  );
}
