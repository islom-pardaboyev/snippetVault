import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useSnippets } from "../hooks/snippets";
import { useToast } from "../hooks/ui";
import { useNewGroup } from "../components/NewGroupDialog";
import { ShareDialog } from "../components/ShareDialog";
import { Icon } from "../components/Icon";
import { EmptyState } from "./Library";
import { langColor } from "../lib/utils";

export function Groups() {
  const { groups, groupMeta, snippets, deleteGroups, updateGroup } = useSnippets();
  const [create, newGroupDialog] = useNewGroup();
  const toast = useToast();
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState(false);
  const dlg = useRef<HTMLDialogElement>(null);
  const [withSnippets, setWithSnippets] = useState(false);
  const [shareGroup, setShareGroup] = useState<string | null>(null);

  const rows = useMemo(() => groups.map((g) => {
    const items = snippets.filter((s) => s.group === g);
    const langs = [...new Set(items.map((s) => s.language))];
    const last = items.reduce((m, s) => (s.updated_at > m ? s.updated_at : m), "");
    return { name: g, count: items.length, langs, last };
  }), [groups, snippets]);

  const ungrouped = snippets.filter((s) => !s.group).length;
  const pickedCount = picked.size;
  const pickedSnippets = rows.filter((r) => picked.has(r.name)).reduce((n, r) => n + r.count, 0);

  useEffect(() => {
    const d = dlg.current;
    if (!d) return;
    if (confirm && !d.open) { setWithSnippets(false); d.showModal(); }
    if (!confirm && d.open) d.close();
  }, [confirm]);

  useEffect(() => {
    if (!selecting) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector("dialog[open]")) { setSelecting(false); setPicked(new Set()); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selecting]);

  const toggle = (g: string) => setPicked((p) => { const n = new Set(p); n.has(g) ? n.delete(g) : n.add(g); return n; });
  const exit = () => { setSelecting(false); setPicked(new Set()); };
  const allPicked = rows.length > 0 && pickedCount === rows.length;

  const doDelete = () => {
    const names = [...picked];
    deleteGroups(names, withSnippets);
    setConfirm(false);
    exit();
    toast(`${names.length} collection${names.length > 1 ? "s" : ""} deleted`, { desc: withSnippets ? "Their snippets are in the Trash for 30 days." : undefined });
  };

  return (
    <div className="anim-rise mx-auto max-w-[1200px]">
      {newGroupDialog}
      <div className="mb-5 flex flex-wrap items-end gap-3.5">
        <div className="min-w-[200px] flex-1">
          <h1 className="text-[30px] font-bold leading-[1.1] tracking-[-0.04em]">Collections</h1>
          <p className="mt-1 text-[13.5px] text-muted">Group snippets by project or topic. A snippet lives in one collection.
            {ungrouped > 0 && <> · <Link to="/" className="underline underline-offset-4 hover:text-ink">{ungrouped} not in one</Link></>}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {rows.length > 0 && (
            selecting ? (
              <>
                <button className="btn h-9" onClick={() => setPicked(allPicked ? new Set() : new Set(rows.map((r) => r.name)))}>
                  <Icon name="check" size={15} /> {allPicked ? "Clear all" : "Select all"}
                </button>
                <button className="btn h-9" onClick={exit}>Cancel</button>
              </>
            ) : (
              <button className="btn h-9" onClick={() => setSelecting(true)}><Icon name="checkSquare" size={15} /> Select</button>
            )
          )}
          {!selecting && <button className="btn btn-primary h-9" onClick={create}><Icon name="folderPlus" size={16} /> New collection</button>}
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState icon="folder" title="No collections yet" text="Create one for each project, like “Work API” or “Dotfiles”, to keep things easy to find.">
          <button className="btn btn-primary h-10" onClick={create}><Icon name="folderPlus" size={16} />Create a collection</button>
        </EmptyState>
      ) : (
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(240px,1fr))]">
          {rows.map((r, i) => {
            const m = groupMeta[r.name] ?? {};
            const c = m.color || "var(--accent)";
            const on = picked.has(r.name);
            const body = (
              <>
                <div className="flex items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-[11px] text-[19px]"
                    style={{ background: `color-mix(in oklch, ${c} 16%, transparent)`, color: c }}>
                    {m.emoji || <Icon name="folder" size={19} />}
                  </span>
                  <span className="ml-auto">
                    {selecting ? (
                      <span className={`grid size-6 place-items-center rounded-md border-2 ${on ? "border-accent bg-accent text-accent-ink" : "border-line-strong"}`}>
                        {on && <Icon name="check" size={15} />}
                      </span>
                    ) : (
                      <button type="button" aria-label={`Share ${r.name}`} title="Share as a read-only link"
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setShareGroup(r.name); }}
                        className={`grid size-8 place-items-center rounded-lg text-faint transition hover:bg-surface-2 hover:text-ink ${m.share_token ? "!text-info" : ""}`}>
                        <Icon name="link" size={15} />
                      </button>
                    )}
                  </span>
                </div>
                <div>
                  <div className="truncate text-[16px] font-[650] tracking-[-0.02em]">{r.name}</div>
                  <div className="text-[13px] text-muted">{r.count === 0 ? "Empty" : `${r.count} snippet${r.count === 1 ? "" : "s"}`}</div>
                </div>
                <div className="flex min-h-2 items-center gap-1">
                  {r.langs.slice(0, 8).map((l) => <span key={l} title={l} className="size-2 rounded-full" style={{ background: langColor(l) }} />)}
                  <span className="ml-auto flex items-center gap-1 text-[12.5px] text-faint">Open<Icon name="arrowRight" size={13} /></span>
                </div>
              </>
            );
            const cls = `flex flex-col gap-3.5 rounded-card border bg-surface p-[18px] text-left [animation:rise_.45s_both] transition-[transform,border-color,box-shadow] duration-200 ${on ? "border-accent ring-2 ring-accent-soft" : "border-line hover:-translate-y-[3px] hover:border-line-strong hover:shadow-float"}`;
            return selecting ? (
              <button key={r.name} type="button" aria-pressed={on} onClick={() => toggle(r.name)} className={cls} style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}>{body}</button>
            ) : (
              <Link key={r.name} to={`/group/${encodeURIComponent(r.name)}`} className={cls} style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}>{body}</Link>
            );
          })}
        </div>
      )}

      {/* bulk action bar */}
      {selecting && (
        <div className="anim-rise fixed inset-x-3 bottom-[calc(88px+var(--inset-bottom))] z-40 mx-auto flex max-w-[560px] items-center gap-3 rounded-2xl border border-line-strong bg-surface p-3 pl-4 shadow-float desk:bottom-6">
          <span className="flex-1 text-sm font-semibold">{pickedCount ? `${pickedCount} selected` : "Select collections to delete"}</span>
          <button className="btn btn-danger-solid" disabled={!pickedCount} onClick={() => setConfirm(true)}>
            <Icon name="trash" size={16} /> Delete
          </button>
        </div>
      )}

      <dialog ref={dlg} onClose={() => setConfirm(false)} onClick={(e) => { if (e.target === dlg.current) setConfirm(false); }}
        className="m-auto w-[min(460px,calc(100vw-28px))] dialog">
        <div className="p-6">
          <div className="mb-4 grid size-11 place-items-center rounded-[12px] bg-danger-soft text-danger-text"><Icon name="trash" size={22} /></div>
          <h2 className="text-[18px] font-[650] tracking-[-0.02em]">Delete {pickedCount} collection{pickedCount === 1 ? "" : "s"}?</h2>
          <p className="mt-1.5 text-sm text-muted">
            {pickedSnippets > 0
              ? `They contain ${pickedSnippets} snippet${pickedSnippets === 1 ? "" : "s"}. By default the snippets are kept and just leave the collection.`
              : "These collections are empty."}
          </p>
          {pickedSnippets > 0 && (
            <label className={`mt-4 flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${withSnippets ? "border-danger bg-danger-soft" : "border-line"}`}>
              <input type="checkbox" className="mt-1 size-4 accent-[var(--danger)]" checked={withSnippets} onChange={(e) => setWithSnippets(e.target.checked)} />
              <span>
                <b className="block text-sm">Also move the {pickedSnippets} snippet{pickedSnippets === 1 ? "" : "s"} inside to the Trash</b>
                <span className="text-[13px] text-muted">You can restore them from the Trash for 30 days.</span>
              </span>
            </label>
          )}
          <div className="mt-6 flex justify-end gap-2.5">
            <button className="btn" onClick={() => setConfirm(false)}>Cancel</button>
            <button className="btn btn-danger-solid" onClick={doDelete}>
              {withSnippets ? "Delete collections & snippets" : "Delete collections"}
            </button>
          </div>
        </div>
      </dialog>

      <ShareDialog
        open={!!shareGroup}
        onClose={() => setShareGroup(null)}
        kind="group"
        title={shareGroup ?? ""}
        group={shareGroup ?? undefined}
        snippets={shareGroup ? snippets.filter((s) => s.group === shareGroup) : []}
        token={shareGroup ? groupMeta[shareGroup]?.share_token : undefined}
        onToken={(t) => { if (shareGroup) updateGroup(shareGroup, { share_token: t }); }}
      />
    </div>
  );
}
