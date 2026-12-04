import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Icon, type IconName } from "./Icon";
import { useSnippets } from "../hooks/snippets";
import { useVault } from "../hooks/vault";
import { useTheme } from "../hooks/ui";
import { LangIcon } from "./LangIcon";
import { parseQuery, scoreSnippet } from "../lib/search";
import { snippetOf } from "../lib/vault";
import type { Snippet } from "../lib/types";

interface Item { id: string; label: string; sub?: string; icon?: IconName; lang?: string; run(): void; section: "Actions" | "Snippets" | "Vault"; }

export function CommandPalette({ open, onClose, onSettings }: { open: boolean; onClose(): void; onSettings(): void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const nav = useNavigate();
  const { snippets } = useSnippets();
  const { status: vaultStatus, entries: vaultEntries } = useVault();
  const { toggle: toggleTheme } = useTheme();
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) { d.showModal(); setQ(""); setIdx(0); setTimeout(() => input.current?.focus(), 0); }
    if (!open && d.open) d.close();
  }, [open]);

  const items = useMemo<Item[]>(() => {
    const go = (p: string) => () => nav(p);
    const actions: Item[] = [
      { id: "a-new", section: "Actions", label: "New snippet", icon: "plus", run: go("/new") },
      { id: "a-lib", section: "Actions", label: "All snippets", icon: "library", run: go("/") },
      { id: "a-fav", section: "Actions", label: "Favorites", icon: "star", run: go("/favorites") },
      { id: "a-ins", section: "Actions", label: "Insights", icon: "chart", run: go("/insights") },
      { id: "a-col", section: "Actions", label: "Collections", icon: "folder", run: go("/groups") },
      { id: "a-vault", section: "Actions", label: "Open Vault", icon: "shield", run: go("/vault") },
      { id: "a-trash", section: "Actions", label: "Trash", icon: "trash", run: go("/trash") },
      { id: "a-theme", section: "Actions", label: "Toggle light / dark", icon: "sun", run: toggleTheme },
      { id: "a-set", section: "Actions", label: "Settings", icon: "sliders", run: onSettings },
    ];
    const needle = q.trim().toLowerCase();
    const parsed = parseQuery(q);
    const searchable = needle.length > 0;
    const list = snippets
      .map((s) => ({ s, score: searchable ? scoreSnippet(s, parsed) : 1 }))
      .filter((x): x is { s: (typeof snippets)[number]; score: number } => x.score !== null)
      .sort((a, b) => (searchable ? b.score - a.score : +new Date(b.s.updated_at) - +new Date(a.s.updated_at)))
      .slice(0, 8)
      .map<Item>(({ s }) => ({ id: s.id, section: "Snippets", label: s.title, sub: s.language, lang: s.language, run: go(`/s/${s.id}`) }));
    const acts = needle ? actions.filter((a) => a.label.toLowerCase().includes(needle)) : actions;
    // While the vault is unlocked, search reaches into it (read-only — opens the vault detail).
    const vault = vaultStatus === "unlocked" && searchable
      ? vaultEntries
          .map(snippetOf)
          .map((s) => ({ s, score: scoreSnippet(s, parsed) }))
          .filter((x): x is { s: Snippet; score: number } => x.score !== null)
          .sort((a, b) => b.score - a.score)
          .slice(0, 5)
          .map<Item>(({ s }) => ({ id: `v-${s.id}`, section: "Vault", label: s.title, sub: s.language, icon: "lock", run: go(`/vault/${s.id}`) }))
      : [];
    return [...acts, ...list, ...vault];
  }, [q, snippets, vaultStatus, vaultEntries, nav, toggleTheme, onSettings]);

  useEffect(() => setIdx(0), [q]);

  const run = (it?: Item) => { if (!it) return; onClose(); setTimeout(it.run, 0); };

  let lastSection = "";
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className="dialog mt-[12vh] max-h-[min(86vh,760px)] w-[min(620px,calc(100vw-28px))] flex-col open:flex">
      <div className="flex items-center gap-3 border-b border-line px-5">
      <Icon name="search" size={18} className="shrink-0 text-faint" />
      <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search snippets or run a command…"
        aria-label="Command palette"
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => Math.min(i + 1, items.length - 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
          else if (e.key === "Enter") { e.preventDefault(); run(items[idx]); }
        }}
        className="min-w-0 flex-1 border-0 bg-transparent py-[18px] text-[17px] text-ink outline-none placeholder:text-faint" />
      <span className="kbd">esc</span>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-2" role="listbox">
        {items.length === 0 && <div className="p-7 text-center text-muted">No matches for “{q}”.</div>}
        {items.map((it, i) => {
          const head = it.section !== lastSection ? (lastSection = it.section) : null;
          return (
            <div key={it.id}>
              {head && <div className="px-3 pb-1 pt-2.5 label-caps">{head}</div>}
              <button role="option" aria-selected={i === idx} onMouseMove={() => setIdx(i)} onClick={() => run(it)}
                className={`flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-left ${i === idx ? "bg-accent-soft" : ""}`}>
                <span className="grid size-7 shrink-0 place-items-center rounded-lg border border-line bg-surface-2 text-muted">
                  {it.icon ? <Icon name={it.icon} size={15} /> : <LangIcon lang={it.lang ?? "Other"} size={9} />}
                </span>
                <span className="flex-1 truncate font-medium">{it.label}</span>
                {it.sub && <span className="text-xs text-faint">{it.sub}</span>}
                {i === idx && <Icon name="arrowRight" size={14} className="text-faint" />}
              </button>
            </div>
          );
        })}
      </div>
      <div className="hidden items-center gap-4 border-t border-line px-4 py-2.5 text-[12px] text-faint sm:flex">
        <span className="flex items-center gap-1.5"><span className="kbd">↑</span><span className="kbd">↓</span>to move</span>
        <span className="flex items-center gap-1.5"><span className="kbd">↵</span>to open</span>
        <span className="ml-auto flex items-center gap-1.5"><span className="kbd">⌘K</span>to toggle</span>
      </div>
    </dialog>
  );
}
