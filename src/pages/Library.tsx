import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useSnippets } from "../hooks/snippets";
import { useVault } from "../hooks/vault";
import { useToast } from "../hooks/ui";
import { SnippetCard } from "../components/SnippetCard";
import { Icon, type IconName } from "../components/Icon";
import { langColor, lineCount, seedSnippets } from "../lib/utils";
import { usePrefs } from "../hooks/prefs";
import { snippetOf } from "../lib/vault";
import type { Snippet } from "../lib/types";
import { useModal } from "../components/Modal";
import { Select } from "../components/Select";
import { GroupEditDialog } from "../components/GroupEditDialog";
import { AddToGroupDialog } from "../components/AddToGroupDialog";
import { SearchChips } from "../components/SearchChips";
import { parseQuery, scoreSnippet, recentSearches, pushRecentSearch, clearRecentSearches } from "../lib/search";

type Sort = "updated" | "created" | "title" | "language" | "size";
const SORTS: [Sort, string][] = [["updated", "Recently updated"], ["created", "Newest first"], ["title", "Title A → Z"], ["language", "Language"], ["size", "Longest"]];
const pref = (k: string, d: string) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };

export function Library({ mode }: { mode: "all" | "favorites" | "lang" | "tag" | "group" }) {
  const { snippets, loaded, saveMany, remove, restore, groupMeta, renameGroup, deleteGroup, updateGroup } = useSnippets();
  const { available: vaultAvailable, status: vaultStatus, entries: vaultEntries, moveGroupIn } = useVault();
  const [editGroup, setEditGroup] = useState(false);
  const [addExisting, setAddExisting] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const params = useParams();
  const [sp, setSp] = useSearchParams();
  const nav = useNavigate();
  const toast = useToast();
  const { confirm } = useModal();
  const [prefs, setPref] = usePrefs();
  const [sort, setSort] = useState<Sort>(() => pref("sv:sort", "updated") as Sort);
  const [view, setView] = useState<"grid" | "list">(() => pref("sv:view", "grid") as "grid" | "list");
  const q = (sp.get("q") ?? "").trim();
  const parsed = useMemo(() => parseQuery(q), [q]);
  const [recent, setRecent] = useState<string[]>(() => recentSearches());
  const lang = mode === "lang" ? params.lang : undefined;
  const tag = mode === "tag" ? params.tag : undefined;
  const group = mode === "group" ? params.group : undefined;
  const [groupBy, setGroupBy] = useState<"none" | "group" | "language">(() => pref("sv:groupby", "none") as "none" | "group" | "language");

  const list = useMemo(() => {
    let l = snippets.slice();
    if (mode === "favorites") l = l.filter((s) => s.favorite);
    if (lang) l = l.filter((s) => s.language === lang);
    if (tag) l = l.filter((s) => s.tags.includes(tag));
    if (group) l = l.filter((s) => s.group === group);
    if (q) {
      const scored = l
        .map((s) => ({ s, score: scoreSnippet(s, parsed) }))
        .filter((x): x is { s: (typeof snippets)[number]; score: number } => x.score !== null);
      l = scored.map((x) => x.s);
      if (parsed.terms.length) return l; // relevance order
    }
    const by: Record<Sort, (a: typeof l[number], b: typeof l[number]) => number> = {
      updated: (a, b) => +new Date(b.updated_at) - +new Date(a.updated_at),
      created: (a, b) => +new Date(b.created_at) - +new Date(a.created_at),
      title: (a, b) => a.title.localeCompare(b.title),
      language: (a, b) => a.language.localeCompare(b.language) || a.title.localeCompare(b.title),
      size: (a, b) => lineCount(b.code) - lineCount(a.code),
    };
    return l.sort(by[sort]);
  }, [snippets, mode, lang, tag, group, q, parsed, sort]);

  const heading = q ? `Results for “${q}”` : mode === "favorites" ? "Favorites" : lang ? lang : tag ? `#${tag}` : group ? group : "All snippets";
  const onSearch = (v: string) => setSp(v ? { q: v } : {}, { replace: true });
  const setP = (k: string, v: string, set: (x: never) => void) => { set(v as never); try { localStorage.setItem(k, v); } catch { /* ignore */ } };
  const sections = useMemo(() => {
    const by = mode === "group" ? "language" : groupBy;
    if (by === "none") return [{ name: "", items: list }];
    const m = new Map<string, typeof list>();
    list.forEach((s) => {
      const k = by === "group" ? s.group || "Ungrouped" : s.language;
      m.set(k, [...(m.get(k) ?? []), s]);
    });
    return [...m.entries()]
      .sort((a, b) => (a[0] === "Ungrouped" ? 1 : b[0] === "Ungrouped" ? -1 : a[0].localeCompare(b[0])))
      .map(([name, items]) => ({ name, items }));
  }, [list, groupBy, mode]);
  // Decrypted vault items are searchable while the vault is unlocked. They appear in their
  // own read-only section — never part of multi-select, delete or group actions.
  const vaultSnippets = useMemo(() => (vaultStatus === "unlocked" ? vaultEntries.map(snippetOf) : []), [vaultEntries, vaultStatus]);
  const showVault = vaultStatus === "unlocked" && !!(q.trim() || lang || tag || group || mode === "favorites");
  const vaultMatches = useMemo(() => {
    if (!showVault) return [];
    let l = vaultSnippets;
    if (mode === "favorites") l = l.filter((s) => s.favorite);
    if (lang) l = l.filter((s) => s.language === lang);
    if (tag) l = l.filter((s) => s.tags.includes(tag));
    if (group) l = l.filter((s) => s.group === group);
    if (q) {
      const scored = l
        .map((s) => ({ s, score: scoreSnippet(s, parsed) }))
        .filter((x): x is { s: Snippet; score: number } => x.score !== null);
      l = scored.sort((a, b) => b.score - a.score).map((x) => x.s);
    } else {
      l = l.slice().sort((a, b) => +new Date(b.updated_at) - +new Date(a.updated_at));
    }
    return l;
  }, [showVault, vaultSnippets, mode, lang, tag, group, q, parsed]);

  const exitSelect = () => { setSelecting(false); setPicked(new Set()); };
  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const allPicked = list.length > 0 && list.every((s) => picked.has(s.id));
  const chosen = list.filter((s) => picked.has(s.id));
  useEffect(() => { exitSelect(); }, [mode, group, lang, tag, q]);
  // remember settled searches (debounced) so they can be re-run from the chips
  useEffect(() => {
    if (q.trim().length < 2) return;
    const t = setTimeout(() => setRecent(pushRecentSearch(q)), 900);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => {
    if (!selecting) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector("dialog[open]")) exitSelect(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selecting]);
  const deleteChosen = async () => {
    const items = chosen;
    if (!items.length) return;
    const ok = await confirm({ title: `Delete ${items.length} snippet${items.length > 1 ? "s" : ""}?`, description: "They move to the Trash and are deleted for good after 30 days.", confirmLabel: "Move to Trash", danger: true });
    if (!ok) return;
    items.forEach((s) => remove(s.id));
    exitSelect();
    toast(`${items.length} snippet${items.length > 1 ? "s" : ""} moved to Trash`, { action: { label: "Undo", run: () => restore(items.map((x) => x.id)) } });
  };
  const removeFromGroup = () => {
    const now = new Date().toISOString();
    const items = chosen;
    void saveMany(items.map((s) => ({ ...s, group: "", updated_at: now })));
    exitSelect();
    toast(`${items.length} removed from collection`, { action: { label: "Undo", run: () => { void saveMany(items); } } });
  };
  const languages = useMemo(() => [...new Set(snippets.map((s) => s.language))], [snippets]);

  return (
    <div className="anim-rise mx-auto max-w-[1200px]">
      {group && <AddToGroupDialog open={addExisting} group={group} onClose={() => setAddExisting(false)} />}
      {group && (
        <GroupEditDialog open={editGroup} name={group} meta={groupMeta[group] ?? {}} onClose={() => setEditGroup(false)}
          onSave={(n, m) => {
            setEditGroup(false);
            if (n !== group) { renameGroup(group, n); updateGroup(n, m); nav(`/group/${encodeURIComponent(n)}`, { replace: true }); }
            else updateGroup(group, m);
            toast("Collection updated");
          }} />
      )}
      <div className="flex flex-col gap-[18px]">
      <div className="flex flex-wrap items-end gap-3.5">
        <div className="min-w-[220px] flex-1">
          <h1 className="flex items-center gap-2.5 text-[30px] font-bold leading-[1.1] tracking-[-0.04em]">
            {group && <span className="size-3.5 rounded-[4px]" style={{ background: groupMeta[group]?.color || "var(--faint)" }} />}
            {lang && <span className="size-3 rounded-full" style={{ background: langColor(lang) }} />}
            {heading}
          </h1>
          <p className="mt-1 text-[13.5px] text-muted">
            {snippets.length === 0 ? "Nothing saved yet" : `${list.length} snippet${list.length === 1 ? "" : "s"}${q ? ` matching “${q}”` : ""}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {group && (
            <>
              <button className="btn h-9" onClick={() => setAddExisting(true)}><Icon name="library" size={15} /><span className="hidden sm:inline">Add existing</span></button>
              <button className="btn h-9" onClick={() => setEditGroup(true)}><Icon name="edit" size={15} /><span className="hidden sm:inline">Edit</span></button>
              {vaultAvailable && list.length > 0 && (
                <button className="btn h-9" title="Encrypt and move this whole collection into the Vault" onClick={async () => {
                  if (vaultStatus !== "unlocked") { toast("Unlock your Vault first", { kind: "info" }); nav("/vault"); return; }
                  const ok = await confirm({ title: `Move “${group}” to the Vault?`, description: `${list.length} snippet${list.length === 1 ? "" : "s"} will be encrypted and removed from your library.`, confirmLabel: "Move to Vault", icon: "shield" });
                  if (!ok) return;
                  const n = await moveGroupIn(group);
                  toast(`Moved ${n} snippet${n === 1 ? "" : "s"} to the Vault`, { desc: "They're encrypted on this device." });
                  nav("/vault");
                }}><Icon name="shield" size={15} /><span className="hidden sm:inline">Vault</span></button>
              )}
              <button className="btn btn-danger btn-icon size-9" aria-label="Delete collection" onClick={async () => {
                const ok = await confirm({ title: `Delete “${group}”?`, description: "Its snippets are kept — they just won't belong to any collection.", confirmLabel: "Delete collection", danger: true });
                if (ok) { deleteGroup(group); nav("/groups", { replace: true }); toast("Collection deleted"); }
              }}><Icon name="trash" size={15} /></button>
            </>
          )}
          {list.length > 0 && (selecting ? (
            <>
              <button className="btn h-9" onClick={() => setPicked(allPicked ? new Set() : new Set(list.map((s) => s.id)))}>
                <Icon name="check" size={15} /> {allPicked ? "Clear all" : "Select all"}
              </button>
              <button className="btn h-9" onClick={exitSelect}>Cancel</button>
            </>
          ) : (
            <button className="btn h-9" onClick={() => setSelecting(true)}><Icon name="checkSquare" size={15} /><span className="hidden sm:inline">Select</span></button>
          ))}
          {mode !== "group" && (
            <Select ariaLabel="Group by" value={groupBy} className="w-[140px]" buttonClass="!h-9 !px-3 text-[13.5px]"
              onChange={(v) => setP("sv:groupby", v, setGroupBy)}
              options={[{ value: "none", label: "No grouping" }, { value: "group", label: "By collection" }, { value: "language", label: "By language" }]} />
          )}
          <Select ariaLabel="Sort" value={sort} align="right" className="w-[170px]" buttonClass="!h-9 !px-3 text-[13.5px]"
            onChange={(v) => setP("sv:sort", v, setSort)} options={SORTS.map(([value, label]) => ({ value, label }))} />
          <div className="hidden shrink-0 gap-0.5 rounded-[10px] border border-line bg-surface-2 p-[3px] sm:inline-flex">
            {(["grid", "list"] as const).map((v) => (
              <button key={v} aria-label={`${v} view`} aria-pressed={view === v} onClick={() => setP("sv:view", v, setView)}
                className={`grid h-7 w-8 place-items-center rounded-[7px] transition ${view === v ? "bg-surface text-ink shadow-[0_1px_3px_oklch(0_0_0/.2)]" : "text-muted hover:text-ink"}`}>
                <Icon name={v} size={15} />
              </button>
            ))}
          </div>
          <button className="btn btn-primary h-9" onClick={() => nav(group ? `/new?group=${encodeURIComponent(group)}` : "/new")}>
            <Icon name="plus" size={16} />{group ? "Add snippet" : "New snippet"}
          </button>
        </div>
      </div>

      {prefs.showTip && snippets.length > 0 && mode === "all" && !q && (
        <div className="flex items-center gap-3 rounded-xl border border-line bg-info-soft px-3.5 py-3">
          <Icon name="sparkles" size={17} className="text-info" />
          <div className="flex-1 text-[13.5px] text-muted"><strong className="font-semibold text-ink">Quick tip:</strong> press{" "}
            <span className="rounded-[5px] border border-line-strong px-1.5 font-mono text-[11.5px] text-ink">/</span> to search and{" "}
            <span className="rounded-[5px] border border-line-strong px-1.5 font-mono text-[11.5px] text-ink">N</span> to create a snippet. Hover a card to copy it in one click.</div>
          <button aria-label="Dismiss tip" onClick={() => setPref("showTip", false)}
            className="grid size-7 place-items-center rounded-[7px] text-faint transition hover:bg-surface-2 hover:text-ink"><Icon name="x" size={14} /></button>
        </div>
      )}

      {languages.length > 1 && mode !== "group" && (
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none]">
          <Link to={mode === "favorites" ? "/favorites" : "/"} className={`chip ${!lang ? "chip-on" : ""}`}>All<span className="font-mono text-[11px] opacity-70">{mode === "favorites" ? snippets.filter((x) => x.favorite).length : snippets.length}</span></Link>
          {languages.map((l) => (
            <Link key={l} to={lang === l ? "/" : `/lang/${encodeURIComponent(l)}`} className={`chip ${lang === l ? "chip-on" : ""}`}>
              <span className="size-[7px] rounded-full" style={{ background: langColor(l) }} />{l}
              <span className="font-mono text-[11px] opacity-70">{snippets.filter((x) => x.language === l).length}</span>
            </Link>
          ))}
        </div>
      )}

      <SearchChips raw={q} languages={languages} onChange={(next) => onSearch(next)} recent={recent}
        onClearRecent={() => { clearRecentSearches(); setRecent([]); }} />

      {(lang || tag || mode === "favorites" || q) && (
        <div className="anim-fade flex flex-wrap items-center gap-2 text-[13px] text-muted">
          <span>Filtered by</span>
          {mode === "favorites" && <FilterPill label="Favorites" onRemove={() => nav(q ? `/?q=${encodeURIComponent(q)}` : "/")} />}
          {lang && <FilterPill label={lang} onRemove={() => nav(q ? `/?q=${encodeURIComponent(q)}` : "/")} />}
          {tag && <FilterPill label={`#${tag}`} onRemove={() => nav(q ? `/?q=${encodeURIComponent(q)}` : "/")} />}
          {q && <FilterPill label={`“${q}”`} onRemove={() => onSearch("")} />}
          <button className="link-btn px-1" onClick={() => nav("/")}>Clear all</button>
        </div>
      )}

      {!loaded ? (
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(300px,1fr))]">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex h-[236px] flex-col gap-3 rounded-card border border-line bg-surface p-4">
              <span className="skeleton h-3 w-2/5 rounded-md" /><span className="skeleton h-[18px] w-3/4 rounded-md" />
              <span className="skeleton flex-1 rounded-[10px]" /><span className="skeleton h-3 w-[55%] rounded-md" />
            </div>
          ))}
        </div>
      ) : list.length === 0 && vaultMatches.length === 0 ? (
        <Empty q={q} filtered={!!(lang || tag)} hasAny={snippets.length > 0} favorites={mode === "favorites"} group={group}
          onExisting={() => setAddExisting(true)} onNew={() => nav(group ? `/new?group=${encodeURIComponent(group)}` : "/new")}
          onClear={() => nav("/")} onBrowse={() => nav("/")}
          onExamples={async () => { const ex = seedSnippets(); await saveMany(ex); toast("Examples added", { desc: `${ex.length} starter snippets are in your library.` }); }} />
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-8">
          {sections.map((sec) => (
            <section key={sec.name || "all"}>
              {sec.name && (
                <h2 className="label-caps mb-3 flex items-center gap-2">
                  {mode !== "group" && groupBy === "group" ? <Icon name="folder" size={14} /> : <span className="size-2 rounded-full" style={{ background: langColor(sec.name) }} />} {sec.name}
                  <span className="font-mono font-medium normal-case tracking-normal">{sec.items.length}</span>
                </h2>
              )}
              <div className={view === "grid" ? "grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(300px,100%),1fr))]" : "grid gap-2.5"}>
                {sec.items.map((s, i) => <SnippetCard key={s.id} s={s} index={i} list={view === "list"} selecting={selecting} picked={picked.has(s.id)} onPick={toggle} />)}
              </div>
            </section>
          ))}
          {vaultMatches.length > 0 && (
            <section>
              <h2 className="label-caps mb-3 flex items-center gap-2 !text-accent">
                <Icon name="shield" size={14} /> In your Vault
                <span className="font-mono font-medium normal-case tracking-normal text-faint">{vaultMatches.length}</span>
              </h2>
              <div className={view === "grid" ? "grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(300px,100%),1fr))]" : "grid gap-2.5"}>
                {vaultMatches.map((s, i) => <SnippetCard key={s.id} s={s} index={i} list={view === "list"} vault to={`/vault/${s.id}`} />)}
              </div>
            </section>
          )}
        </div>
      )}
      </div>

      {selecting && (
        <div className="fixed inset-x-0 bottom-[calc(84px+var(--inset-bottom))] z-40 flex justify-center px-4 desk:bottom-6 desk:pl-[252px]">
          <div className="anim-rise flex flex-wrap items-center gap-2 rounded-2xl border border-line-strong bg-surface p-2 pl-4 shadow-float">
            <span className="text-[13.5px] font-semibold">{picked.size} selected</span>
            {group && <button className="btn" disabled={!picked.size} onClick={removeFromGroup}>Remove from collection</button>}
            <button className="btn btn-danger" disabled={!picked.size} onClick={deleteChosen}><Icon name="trash" size={16} /> Delete</button>
          </div>
        </div>
      )}
    </div>
  );
}

function FilterPill({ label, onRemove }: { label: string; onRemove(): void }) {
  return (
    <span className="flex h-7 items-center gap-1.5 rounded-lg bg-accent-soft pl-2.5 pr-1.5 font-medium text-ink">
      {label}
      <button onClick={onRemove} aria-label={`Remove filter ${label}`} className="grid size-5 place-items-center rounded-[5px] text-muted transition hover:bg-surface-3 hover:text-ink">
        <Icon name="x" size={12} />
      </button>
    </span>
  );
}

export function EmptyState({ icon, title, text, children }: { icon: IconName; title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="anim-rise flex flex-col items-center gap-2.5 rounded-[20px] border-[1.5px] border-dashed border-line-strong bg-surface px-5 py-16 text-center">
      <span className="mb-2 grid size-14 place-items-center rounded-2xl bg-accent-soft text-accent"><Icon name={icon} size={26} /></span>
      <h2 className="text-[21px] font-bold tracking-[-0.03em]">{title}</h2>
      <p className="mb-3 max-w-[44ch] text-muted [text-wrap:pretty]">{text}</p>
      {children && <div className="flex flex-wrap justify-center gap-2.5">{children}</div>}
    </div>
  );
}

function Empty({ q, filtered, hasAny, favorites, group, onExisting, onNew, onExamples, onClear, onBrowse }: {
  q: string; filtered: boolean; hasAny: boolean; favorites: boolean; group?: string;
  onExisting(): void; onNew(): void; onExamples(): void; onClear(): void; onBrowse(): void;
}) {
  if (!hasAny && !group) return (
    <EmptyState icon="library" title="Your library is empty" text="Save the code you keep rewriting — commands, hooks, queries. It syncs to every device, even offline.">
      <button className="btn btn-primary h-10" onClick={onNew}><Icon name="plus" size={16} />Create your first snippet</button>
      <button className="btn h-10" onClick={onExamples}><Icon name="sparkles" size={16} />Add examples</button>
    </EmptyState>
  );
  if (q || filtered) return (
    <EmptyState icon="search" title="Nothing matches" text="Try a different word, or remove a filter. Search looks at titles, tags, descriptions and code.">
      <button className="btn btn-primary h-10" onClick={onClear}><Icon name="restore" size={16} />Clear filters</button>
    </EmptyState>
  );
  if (favorites) return (
    <EmptyState icon="star" title="No favorites yet" text="Tap the star on any snippet to pin it here for quick access.">
      <button className="btn btn-primary h-10" onClick={onBrowse}><Icon name="library" size={16} />Browse all snippets</button>
    </EmptyState>
  );
  return (
    <EmptyState icon="folder" title={group ? `“${group}” is empty` : "Nothing here yet"} text="Add snippets on this topic and they'll all live together here.">
      <button className="btn btn-primary h-10" onClick={onNew}><Icon name="plus" size={16} />Add a snippet</button>
      {group && hasAny && <button className="btn h-10" onClick={onExisting}><Icon name="library" size={16} />Add existing snippets</button>}
    </EmptyState>
  );
}
