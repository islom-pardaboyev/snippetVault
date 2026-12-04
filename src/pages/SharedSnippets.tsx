import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useSnippets } from "../hooks/snippets";
import { useToast } from "../hooks/ui";
import { Icon } from "../components/Icon";
import { EmptyState } from "./Library";
import { copyText, langColor } from "../lib/utils";
import { revokeShare, shareUrl, getShareMeta, expiryLabel, type ShareMeta } from "../lib/share";
import type { GroupMeta, Snippet } from "../lib/types";

/** Lists everything the user has published as a read-only link, with copy / open / revoke. */
export function SharedSnippets() {
  const { snippets, groupMeta, save, updateGroup } = useSnippets();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [metas, setMetas] = useState<Record<string, ShareMeta>>({});

  const sharedSnippets = snippets.filter((s) => s.share_token);
  const sharedGroups = Object.entries(groupMeta).filter(([, m]) => m.share_token) as Array<[string, GroupMeta]>;
  const total = sharedSnippets.length + sharedGroups.length;
  const tokenKey = [...sharedSnippets.map((s) => s.share_token!), ...sharedGroups.map(([, m]) => m.share_token!)].filter(Boolean).join(",");

  // Load each share's view count + expiry (a handful of tiny reads).
  useEffect(() => {
    const tokens = tokenKey ? tokenKey.split(",") : [];
    if (!tokens.length) { setMetas({}); return; }
    let alive = true;
    Promise.all(tokens.map(async (t) => [t, await getShareMeta(t)] as const))
      .then((rows) => {
        if (!alive) return;
        const m: Record<string, ShareMeta> = {};
        rows.forEach(([t, meta]) => { if (meta) m[t] = meta; });
        setMetas(m);
      })
      .catch(() => { /* offline — leave stats blank */ });
    return () => { alive = false; };
  }, [tokenKey]);

  const stats = useMemo(() => (token: string) => {
    const m = metas[token];
    if (!m) return "";
    const v = m.views ?? 0;
    return `${v} view${v === 1 ? "" : "s"} · ${expiryLabel(m.expires_at)}`;
  }, [metas]);

  const copy = async (token: string) => { if (await copyText(shareUrl(token))) toast("Link copied", { desc: "Anyone with it can read this snippet." }); };

  const revokeSnippet = async (s: Snippet) => {
    if (!s.share_token) return;
    setBusy(s.share_token);
    try { await revokeShare(s.share_token); } catch { /* best effort */ }
    save({ ...s, share_token: "" });
    setBusy(null);
    toast("Link revoked", { kind: "info", desc: "The old link no longer works." });
  };

  const revokeGroup = async (name: string, token: string) => {
    setBusy(token);
    try { await revokeShare(token); } catch { /* best effort */ }
    updateGroup(name, { share_token: "" });
    setBusy(null);
    toast("Link revoked", { kind: "info", desc: "The old link no longer works." });
  };

  const linkText = (token: string) => shareUrl(token).replace(/^https?:\/\//, "");

  return (
    <div className="anim-rise mx-auto flex max-w-[1000px] flex-col gap-5">
      <div>
        <h1 className="text-[30px] font-bold leading-[1.1] tracking-[-0.04em]">Shared links</h1>
        <p className="mt-1 text-[13.5px] text-muted">
          {total === 0
            ? "Read-only links you've published from your library."
            : `${total} link${total === 1 ? "" : "s"} · anyone with a link can read it, but can't edit it or see the rest of your library.`}
        </p>
      </div>

      {total === 0 ? (
        <EmptyState icon="link" title="Nothing shared yet" text="Open a snippet or a collection and press Share link to publish a read-only copy — code, images and notes.">
          <Link to="/" className="btn btn-primary h-10"><Icon name="library" size={16} />Browse snippets</Link>
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-6">
          {sharedSnippets.length > 0 && (
            <section>
              <h2 className="label-caps mb-2.5">Snippets · {sharedSnippets.length}</h2>
              <div className="space-y-2.5">
                {sharedSnippets.map((s) => (
                  <ShareRow key={s.id} to={`/s/${s.id}`} dot={langColor(s.language)}
                    title={s.title || "Untitled"} meta={`${s.language} · ${linkText(s.share_token!)}`} stats={stats(s.share_token!)}
                    href={shareUrl(s.share_token!)} busy={busy === s.share_token}
                    onCopy={() => copy(s.share_token!)} onRevoke={() => revokeSnippet(s)} />
                ))}
              </div>
            </section>
          )}

          {sharedGroups.length > 0 && (
            <section>
              <h2 className="label-caps mb-2.5">Collections · {sharedGroups.length}</h2>
              <div className="space-y-2.5">
                {sharedGroups.map(([name, m]) => (
                  <ShareRow key={name} to={`/group/${encodeURIComponent(name)}`}
                    dot={m.color || "var(--faint)"}
                    title={name} meta={linkText(m.share_token!)} stats={stats(m.share_token!)} href={shareUrl(m.share_token!)}
                    busy={busy === m.share_token} onCopy={() => copy(m.share_token!)} onRevoke={() => revokeGroup(name, m.share_token!)} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

function ShareRow({ to, dot, title, meta, stats, href, busy, onCopy, onRevoke }: {
  to: string; dot: string; title: string; meta: string; stats?: string; href: string; busy: boolean;
  onCopy(): void; onRevoke(): void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-card border border-line bg-surface p-3.5 [animation:rise_.3s_both]">
      <span className="grid size-10 shrink-0 place-items-center rounded-[11px] bg-info-soft text-info"><Icon name="link" size={17} /></span>
      <div className="flex min-w-[200px] flex-1 flex-col gap-px">
        <Link to={to} className="truncate font-semibold hover:underline">{title}</Link>
        <span className="flex items-center gap-1.5 truncate text-[12.5px] text-muted" title={href}><span className="size-[7px] shrink-0 rounded-full" style={{ background: dot }} />{meta}</span>
        {stats && <span className="truncate text-[12px] text-faint">{stats}</span>}
      </div>
      <div className="flex gap-2">
        <button className="btn btn-md" onClick={onCopy}><Icon name="copy" size={14} />Copy link</button>
        <a className="btn btn-md w-[34px] px-0" href={href} target="_blank" rel="noreferrer" aria-label="Open link" title="Preview what others see"><Icon name="external" size={14} /></a>
        <button className="btn btn-md btn-danger w-[34px] px-0" onClick={onRevoke} disabled={busy} aria-label="Revoke link" title="Revoke link">
          <Icon name={busy ? "refresh" : "trash"} size={14} className={busy ? "anim-spin" : ""} />
        </button>
      </div>
    </div>
  );
}
