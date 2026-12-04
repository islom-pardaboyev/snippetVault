import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSnippets } from "../hooks/snippets";
import { Icon } from "../components/Icon";
import { EmptyState } from "./Library";
import { langColor, lineCount, timeAgo } from "../lib/utils";
import { findDuplicateGroups } from "../lib/similar";

export function Insights() {
  const { snippets } = useSnippets();
  const nav = useNavigate();

  const d = useMemo(() => {
    const langs: Record<string, number> = {}, tags: Record<string, number> = {};
    let lines = 0;
    snippets.forEach((s) => {
      langs[s.language] = (langs[s.language] ?? 0) + 1;
      s.tags.forEach((t) => (tags[t] = (tags[t] ?? 0) + 1));
      lines += lineCount(s.code);
    });
    const langList = Object.entries(langs).sort((a, b) => b[1] - a[1]);
    const tagList = Object.entries(tags).sort((a, b) => b[1] - a[1]).slice(0, 18);
    const recent = [...snippets].sort((a, b) => +new Date(b.updated_at) - +new Date(a.updated_at)).slice(0, 6);
    return { langList, tagList, lines, recent, favs: snippets.filter((s) => s.favorite).length };
  }, [snippets]);

  const dupes = useMemo(() => findDuplicateGroups(snippets), [snippets]);

  if (!snippets.length) {
    return (
      <div className="mx-auto flex max-w-[1200px] flex-col gap-4">
        <h1 className="text-[30px] font-bold tracking-[-0.04em]">Insights</h1>
        <EmptyState icon="chart" title="Insights appear as you save" text="Add a few snippets and you'll see your languages, tags and activity here.">
          <button className="btn btn-primary h-10" onClick={() => nav("/new")}><Icon name="plus" size={16} />New snippet</button>
        </EmptyState>
      </div>
    );
  }

  const max = d.langList[0][1];
  const tile = "rounded-card border border-line bg-surface p-5";
  const dot = (l: string) => <span className="size-2 shrink-0 rounded-full" style={{ background: langColor(l) }} />;
  return (
    <div className="anim-rise mx-auto flex max-w-[1200px] flex-col gap-4">
      <h1 className="mb-1 text-[30px] font-bold tracking-[-0.04em]">Insights</h1>
      <div className="grid gap-3.5 [grid-template-columns:repeat(auto-fit,minmax(170px,1fr))]">
        {([[snippets.length, "snippets saved"], [d.favs, "favorites"], [d.langList.length, "languages"], [d.lines, "lines of code"]] as const).map(([n, l], i) => (
          <div key={l} className={`rounded-card border p-5 [animation:rise_.4s_both] ${i === 0 ? "border-accent bg-accent text-accent-ink" : "border-line bg-surface"}`} style={{ animationDelay: `${i * 50}ms` }}>
            <div className="text-[40px] font-bold leading-none tracking-[-0.05em] tabular-nums">{n.toLocaleString()}</div>
            <div className={`mt-1.5 text-[13.5px] opacity-85 ${i === 0 ? "" : "text-muted"}`}>{l}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr))]">
        <section className={`${tile} flex flex-col gap-3`}>
          <h2 className="mb-1 text-[15px] font-[650]">Languages</h2>
          {d.langList.map(([l, n], i) => (
            <Link key={l} to={`/lang/${encodeURIComponent(l)}`} className="grid grid-cols-[110px_1fr_30px] items-center gap-3 text-[13.5px]">
              <span className="flex items-center gap-2 truncate">{dot(l)}{l}</span>
              <span className="h-2.5 overflow-hidden rounded-[5px] bg-surface-3">
                <span className="anim-grow block h-full rounded-[5px]" style={{ width: `${(n / max) * 100}%`, background: langColor(l), animationDelay: `${i * 60}ms` }} />
              </span>
              <span className="text-right font-mono text-[12px] text-muted">{n}</span>
            </Link>
          ))}
        </section>
        <div className="flex flex-col gap-4">
          <section className={tile}>
            <h2 className="mb-3 text-[15px] font-[650]">Top tags</h2>
            {d.tagList.length === 0 ? <p className="text-[13.5px] text-muted">No tags yet.</p> : (
              <div className="flex flex-wrap gap-1.5">
                {d.tagList.map(([t, n]) => (
                  <Link key={t} to={`/tag/${encodeURIComponent(t)}`} className="tag-pill gap-1.5">#{t}<span className="font-mono text-faint">{n}</span></Link>
                ))}
              </div>
            )}
          </section>
          <section className={tile}>
            <h2 className="mb-2 text-[15px] font-[650]">Recently touched</h2>
            {d.recent.map((s) => (
              <Link key={s.id} to={`/s/${s.id}`} className="flex items-center gap-2.5 rounded-[9px] p-2 transition hover:bg-surface-2">
                {dot(s.language)}
                <span className="flex-1 truncate font-medium">{s.title}</span>
                <span className="text-[12px] text-faint">{timeAgo(s.updated_at)}</span>
              </Link>
            ))}
          </section>
        </div>
      </div>

      {dupes.length > 0 && (
        <section className="flex flex-col gap-2.5 rounded-card border border-warn bg-warn-soft p-5">
          <h2 className="flex items-center gap-2 text-[15px] font-[650]"><Icon name="copy" size={16} className="text-warn" />Possible duplicates
            <span className="font-mono text-[12px] text-muted">{dupes.length}</span></h2>
          <p className="text-[13px] text-muted">These look like the same code saved more than once. Open one and delete the extras if you like.</p>
          <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr))]">
            {dupes.slice(0, 6).map((g) => (
              <div key={g.id} className="rounded-xl border border-line bg-surface p-1.5">
                {g.items.map((s) => (
                  <Link key={s.id} to={`/s/${s.id}`} className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 transition hover:bg-surface-2">
                    {dot(s.language)}
                    <span className="min-w-0 flex-1 truncate font-medium">{s.title}</span>
                    <span className="shrink-0 text-[12px] text-faint">{timeAgo(s.updated_at)}</span>
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
