import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";
import { DEMO, useAuth } from "../hooks/auth";
import { useToast } from "../hooks/ui";
import { copyText } from "../lib/utils";
import { createShare, revokeShare, shareUrl, getShareMeta, expiresAtFromTtl, expiryLabel, EXPIRY_OPTIONS } from "../lib/share";
import type { Snippet } from "../lib/types";

interface Props {
  open: boolean;
  onClose(): void;
  kind: "snippet" | "group";
  title: string;
  group?: string;
  snippets: Snippet[];
  /** Existing token, so re-opening shows the same link instead of creating a new one. */
  token?: string;
  /** Called with the token after create, or "" after revoke. */
  onToken(token: string): void;
}

const TTL_CHIPS: { v: string; label: string }[] = [
  { v: "1h", label: "1 hour" }, { v: "1d", label: "1 day" }, { v: "7d", label: "7 days" }, { v: "30d", label: "30 days" }, { v: "never", label: "Never" },
];

const HOURS: Record<string, number | null> = Object.fromEntries(EXPIRY_OPTIONS.map((o) => [o.value, o.hours]));

/** Pick the expiry option that best matches an absolute date. */
function ttlFromExpiry(iso: string | null): string {
  if (!iso) return "never";
  const hrs = (new Date(iso).getTime() - Date.now()) / 3600_000;
  if (hrs <= 0) return "never";
  let best = "never", bestDiff = Infinity;
  for (const o of EXPIRY_OPTIONS) {
    if (!o.hours) continue;
    const d = Math.abs(o.hours - hrs);
    if (d < bestDiff) { bestDiff = d; best = o.value; }
  }
  return best;
}

/**
 * Creates a public, read-only share link for a snippet or a whole group and lets
 * the owner copy it, set an expiry, refresh its contents, or revoke it.
 */
export function ShareDialog({ open, onClose, kind, title, group, snippets, token, onToken }: Props) {
  const { user } = useAuth();
  const toast = useToast();
  const ref = useRef<HTMLDialogElement>(null);
  const started = useRef(false);
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [ttl, setTtl] = useState("never");
  const [views, setViews] = useState<number | null>(null);
  const [expires, setExpires] = useState<string | null>(null);
  const [revoked, setRevoked] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const run = useCallback(async (existing?: string, ttlValue?: string) => {
    if (!user) return;
    const chosen = ttlValue ?? ttl;
    setBusy(true);
    setError("");
    const expires_at = expiresAtFromTtl(HOURS[chosen] ?? null);
    const ok = await createShare(
      { uid: user.uid, name: user.displayName || user.email || "Someone" },
      { token: existing, kind, title, group, snippets, expires_at },
    );
    setLink(ok);
    setExpires(expires_at);
    onToken(ok);
    setBusy(false);
    if (existing) toast("Share link updated");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, kind, title, group, snippets, onToken, toast, ttl]);

  // On open: reuse an existing link, otherwise mint a fresh one.
  useEffect(() => {
    if (!open) { started.current = false; return; }
    if (started.current) return;
    started.current = true;
    setCopied(false);
    setRevoked(false);
    setError("");
    setViews(null);
    setExpires(null);
    setTtl("never");
    if (token) { setLink(token); return; }
    if (!user) { setLink(""); return; }
    setLink("");
    run("", "never").catch((e) => { setError((e as Error).message || "Could not create the link."); setBusy(false); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Load view count and current expiry when re-opening an existing link.
  useEffect(() => {
    if (!open || !token) return;
    let alive = true;
    getShareMeta(token).then((m) => {
      if (!alive || !m) return;
      setViews(m.views ?? 0);
      setExpires(m.expires_at ?? null);
      setTtl(ttlFromExpiry(m.expires_at ?? null));
    }).catch(() => { /* offline — leave the defaults */ });
    return () => { alive = false; };
  }, [open, token]);

  const copy = async () => {
    if (!link) return;
    if (await copyText(shareUrl(link))) {
      setCopied(true);
      toast("Link copied", { desc: "Anyone with it can read this snippet." });
      setTimeout(() => setCopied(false), 1600);
    }
  };

  const revoke = async () => {
    if (!link) return;
    setBusy(true);
    try { await revokeShare(link); } catch { /* best effort */ }
    setLink("");
    onToken("");
    setBusy(false);
    setRevoked(true);
    toast("Link revoked", { desc: "Anyone who opens it now sees a “link not found” page." });
  };

  const refresh = () => run(link).catch((e) => { setError((e as Error).message || "Could not refresh the link."); setBusy(false); });

  const changeTtl = (v: string) => {
    setTtl(v);
    // apply immediately to an existing link
    if (link && user) run(link, v).catch((e) => { setError((e as Error).message || "Could not update the expiry."); setBusy(false); });
  };

  const url = link ? shareUrl(link) : "";

  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className="dialog w-[min(520px,calc(100vw-28px))]">
      {open && (
        <div className="flex max-h-[calc(100dvh-1.5rem)] flex-col gap-4 overflow-y-auto p-6">
          <span className="grid size-11 place-items-center rounded-[12px] bg-accent-soft text-accent"><Icon name="link" size={20} /></span>
          <div>
            <h2 className="mb-1.5 text-[18px] font-[650] tracking-[-0.02em]">Share {kind === "group" ? "collection" : "snippet"}</h2>
            <p className="text-muted [text-wrap:pretty]">
              Anyone with the link can read <strong className="font-semibold text-ink">{title || "this"}</strong> — {kind === "group" ? "the code, images and notes of every snippet in it" : "its code, images and notes"}.
              They can't edit it or see the rest of your library. Revoke any time.
            </p>
          </div>

          {DEMO ? (
            <div className="flex items-center gap-2.5 rounded-[10px] border border-line bg-info-soft p-3 text-[13px]">
              <Icon name="info" size={16} className="shrink-0 text-info" />
              Sharing writes a public copy to the cloud, so it needs a real signed-in account. Demo mode is offline-only.
            </div>
          ) : (
            <>
              {busy && !url && (
                <div className="flex items-center gap-2.5 rounded-[10px] border border-line bg-surface-2 p-3 text-muted">
                  <span className="anim-spin text-accent"><Icon name="refresh" size={16} /></span> Creating link…
                </div>
              )}
              {url && (
                <>
                  <div className="anim-fade flex flex-col gap-1.5">
                    <span className="text-[12.5px] font-semibold text-muted">Read-only link</span>
                    <div className="flex gap-2">
                      <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} aria-label="Share link"
                        className="h-[42px] min-w-0 flex-1 rounded-[10px] border border-line bg-surface-2 px-3 font-mono text-[13px] text-ink outline-none focus:border-accent focus:ring-[3px] focus:ring-accent-soft" />
                      <button type="button" onClick={copy}
                        className={`btn h-[42px] shrink-0 border-0 px-3.5 text-accent-ink transition-colors ${copied ? "bg-ok hover:bg-ok" : "bg-accent hover:bg-accent-hover"}`}>
                        <Icon name={copied ? "check" : "copy"} size={15} /> {copied ? "Copied" : "Copy"}
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2">
                    <span className="text-[12.5px] font-semibold text-muted">Link expires after</span>
                    <div className="flex flex-wrap gap-1.5">
                      {TTL_CHIPS.map((o) => (
                        <button key={o.v} type="button" aria-pressed={ttl === o.v} disabled={busy} onClick={() => changeTtl(o.v)}
                          className={`h-8 rounded-full border px-3 text-[13px] font-medium transition-all ${ttl === o.v ? "border-ink bg-ink text-bg" : "border-line-strong bg-surface text-muted hover:text-ink"}`}>
                          {o.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-[10px] border border-line bg-surface-2 px-3 py-2.5 text-[12.5px] text-muted">
                    <span className="flex items-center gap-1.5"><Icon name="eye" size={14} className="text-faint" />Read-only · no sign-in needed{kind === "group" && snippets.length > 0 ? ` · ${snippets.length} snippet${snippets.length > 1 ? "s" : ""}` : ""}</span>
                    <span className="flex items-center gap-1.5"><Icon name="chart" size={14} className="text-faint" />{views === null ? "0 views" : `${views} view${views === 1 ? "" : "s"}`}</span>
                    <span className="flex items-center gap-1.5"><span className="size-[7px] rounded-full" style={{ background: expires ? "var(--warn)" : "var(--ok)" }} />{expires ? expiryLabel(expires) : "Never expires"}</span>
                  </div>
                </>
              )}
              {revoked && !url && (
                <div className="flex flex-wrap items-center gap-2.5 rounded-[10px] border border-line bg-info-soft p-3 text-[13px]">
                  <Icon name="info" size={16} className="text-info" />
                  <span className="flex-1">This {kind === "group" ? "collection" : "snippet"} isn't shared. The old link no longer works.</span>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => { setRevoked(false); run("", ttl).catch((e) => { setError((e as Error).message || "Could not create the link."); setBusy(false); }); }}>Create new link</button>
                </div>
              )}
              {error && <p role="alert" className="flex items-center gap-1.5 text-[13px] text-danger-text"><Icon name="alert" size={14} />{error}</p>}
            </>
          )}

          <div className="mt-1 flex flex-wrap justify-end gap-2">
            {!DEMO && link && (
              <button type="button" className="btn btn-ghost !text-muted hover:!text-ink" onClick={refresh} disabled={busy} title="Update the shared copy with your latest edits">
                <Icon name="refresh" size={15} /> Refresh
              </button>
            )}
            {!DEMO && link && (
              <button type="button" className="btn btn-danger mr-auto order-first" onClick={revoke} disabled={busy}><Icon name="link" size={15} /> Revoke link</button>
            )}
            <button type="button" className="btn" onClick={onClose}>Done</button>
          </div>
        </div>
      )}
    </dialog>
  );
}
