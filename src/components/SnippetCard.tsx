import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { Snippet } from "../lib/types";
import { timeAgo, isPage, langColor } from "../lib/utils";
import { noteText } from "../lib/note";
import { useCopySnippet } from "../hooks/useCopy";
import { highlightLines } from "../lib/highlight";
import { Icon } from "./Icon";
import { useSnippets } from "../hooks/snippets";

export function StarButton({ s, size = 16 }: { s: Snippet; size?: number }) {
  const { save } = useSnippets();
  const [pop, setPop] = useState(0);
  return (
    <button
      aria-label={s.favorite ? "Remove from favorites" : "Add to favorites"} aria-pressed={s.favorite}
      title={s.favorite ? "Remove from favorites" : "Add to favorites"}
      onClick={(e) => { e.stopPropagation(); setPop((p) => p + 1); save({ ...s, favorite: !s.favorite }); }}
      className={`grid size-7 place-items-center rounded-[7px] transition hover:bg-surface-2 ${s.favorite ? "text-star" : "text-faint hover:text-ink"}`}
    >
      <Icon key={pop} name="star" size={size} fill={s.favorite} className={pop ? "anim-pop" : ""} />
    </button>
  );
}

export function SnippetCard({ s, index = 0, list = false, selecting = false, picked = false, vault = false, to, onPick }: { s: Snippet; index?: number; list?: boolean; selecting?: boolean; picked?: boolean; vault?: boolean; to?: string; onPick?(id: string): void }) {
  const nav = useNavigate();
  const copy = useCopySnippet();
  const { groupMeta } = useSnippets();
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const page = isPage(s.language);
  const preview: string[] = page ? [] : highlightLines(s.code.split("\n").slice(0, 7).join("\n"), s.language);
  const open = () => (selecting && !vault ? onPick?.(s.id) : nav(to ?? `/s/${s.id}`));
  const doCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (await copy(s)) { setCopied(true); window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setCopied(false), 1600); }
  };
  const pick = selecting && !vault;

  return (
    <article
      role={pick ? "checkbox" : "link"} aria-checked={pick ? picked : undefined} tabIndex={0} onClick={open} draggable={!selecting && !vault}
      onDragStart={(e) => { e.dataTransfer.setData("text/x-snippet-id", s.id); e.dataTransfer.effectAllowed = "move"; }}
      onKeyDown={(e) => { if (e.key === "Enter" || (pick && e.key === " ")) { e.preventDefault(); open(); } }}
      style={{ animationDelay: `${Math.min(index, 12) * 30}ms` }}
      className={`group relative cursor-pointer rounded-card border bg-surface p-4 [animation:rise_.45s_both] transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-[3px] hover:border-line-strong hover:shadow-float ${picked ? "border-accent ring-2 ring-accent-soft" : "border-line"} ${list ? "flex items-center gap-4 py-3" : "flex flex-col gap-2.5"}`}
    >
      <div className={list ? "flex min-w-0 flex-1 flex-col gap-1" : "contents"}>
        <div className="flex items-center gap-2 text-[12.5px] font-medium text-muted">
          {pick && (
            <span aria-hidden className={`grid size-5 shrink-0 place-items-center rounded-md border ${picked ? "border-accent bg-accent text-accent-ink" : "border-line-strong"}`}>
              {picked && <Icon name="check" size={14} />}
            </span>
          )}
          <span className="size-2 shrink-0 rounded-full" style={{ background: langColor(s.language) }} />
          {s.language}
          {s.group && (
            <><span className="text-faint">·</span>
              <span className="flex min-w-0 items-center gap-[5px] truncate"><Icon name="folder" size={13} style={groupMeta[s.group]?.color ? { color: groupMeta[s.group]?.color } : undefined} />{s.group}</span></>
          )}
          {!list && (vault
            ? <span className="ml-auto grid size-7 place-items-center text-accent" title="In the Vault"><Icon name="shield" size={15} /></span>
            : <span className="ml-auto"><StarButton s={s} /></span>)}
        </div>
        <h3 className="text-[16px] font-[650] leading-[1.3] tracking-[-0.02em]">{s.title}</h3>
        {!list && s.description && <p className="-mt-1 line-clamp-2 text-[13px] text-muted">{s.description}</p>}
        {!list && (
          page ? (
            <p className="code-fade max-h-28 overflow-hidden whitespace-pre-wrap break-words rounded-[10px] border border-line bg-code px-3 py-2.5 text-[13px] leading-[1.65] text-muted">
              {noteText(s.notes) || "Empty page"}
            </p>
          ) : (
            <pre className="code-fade max-h-28 overflow-hidden rounded-[10px] border border-line bg-code px-3 py-2.5 font-mono text-[12px] leading-[1.65] text-[var(--t-text)]">
              <code dangerouslySetInnerHTML={{ __html: preview.join("\n") }} />
            </pre>
          )
        )}
        <div className="mt-auto flex flex-wrap items-center gap-2 text-[12.5px] text-faint">
          {s.tags.slice(0, 3).map((t) => <span key={t} className="text-muted">#{t}</span>)}
          <span>{timeAgo(s.updated_at)}</span>
          {(s.image_count ?? 0) > 0 && <span className="flex items-center gap-[3px] text-muted" title="Has images"><Icon name="image" size={13} />{s.image_count}</span>}
          {s.share_token && <span className="flex items-center text-info" title="Shared by link"><Icon name="link" size={13} /></span>}
          {!list && (
            <button onClick={doCopy}
              className={`ml-auto flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-[12.5px] font-semibold transition-all duration-150 hover:border-line-strong ${copied ? "border-ok bg-ok-soft text-ok" : "border-line bg-surface-2 text-ink opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100"}`}>
              <Icon name={copied ? "check" : "copy"} size={13} />{copied ? "Copied" : "Copy"}
            </button>
          )}
        </div>
      </div>
      {list && <>{!vault && <StarButton s={s} />}<Icon name="chevronRight" className="text-faint" /></>}
    </article>
  );
}
