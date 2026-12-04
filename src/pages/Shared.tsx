import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getShare, bumpShareViews, expiryLabel, type ShareBundle, type SharedSnippet } from "../lib/share";
import { CodeBlock } from "../components/CodeBlock";
import { ImageGallery } from "../components/ImageGallery";
import { LangIcon } from "../components/LangIcon";
import { LogoMark } from "../components/Logo";
import { Icon } from "../components/Icon";
import { CopyMenu } from "../components/CopyMenu";
import { NoteView } from "../components/RichNote";
import { hasNoteText, noteImageIds } from "../lib/note";
import { isPage, timeAgo } from "../lib/utils";

/**
 * Public, read-only view of a shared snippet or group: /share/:token
 *
 * Rendered outside the auth gate and without the app shell — anyone with the
 * link can read it. Shows the code, images, description and notes.
 */
export function Shared() {
  const { token = "" } = useParams();
  const [bundle, setBundle] = useState<ShareBundle | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const bumped = useRef(false);

  useEffect(() => {
    let alive = true;
    setState("loading");
    bumped.current = false;
    getShare(token)
      .then((b) => {
        if (!alive) return;
        if (!b) { setState("missing"); return; }
        setBundle(b);
        setState("ready");
        if (!bumped.current) { bumped.current = true; void bumpShareViews(token); }
      })
      .catch(() => alive && setState("error"));
    return () => { alive = false; };
  }, [token]);

  useEffect(() => {
    document.title = bundle ? `${bundle.meta.title} · Kept` : "Kept";
  }, [bundle]);

  const meta = bundle?.meta;

  return (
    <div className="min-h-screen bg-bg text-ink">
      <header className="sticky top-0 z-20 flex items-center gap-2.5 border-b border-line bg-bg/85 px-5 py-3 backdrop-blur-md">
        <Link to="/" className="flex items-center gap-2.5">
          <LogoMark size={30} />
          <span className="text-[17px] font-bold tracking-[-0.03em]">Kept</span>
        </Link>
        <span className="ml-1.5 inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-0.5 text-[12px] text-muted">
          <Icon name="eye" size={13} /> Read-only
        </span>
        <Link to="/" className="btn btn-md ml-auto"><Icon name="arrowLeft" size={14} />Open Kept</Link>
      </header>

      <main className="mx-auto max-w-[900px] px-[18px] pb-16 pt-8">
        {state === "loading" && (
          <>
            <div className="skeleton h-9 w-2/3 rounded-lg" />
            <div className="skeleton mt-3 h-4 w-1/3 rounded" />
            <div className="skeleton mt-8 h-64 rounded-card" />
          </>
        )}

        {state === "missing" && (
          <div className="anim-rise mx-auto mt-16 max-w-[46ch] text-center">
            <div className="mx-auto mb-5 grid size-14 place-items-center rounded-2xl border border-line bg-surface-2 text-muted"><Icon name="link" size={24} /></div>
            <h1 className="text-[20px] font-[650] tracking-[-0.02em]">This link isn’t available</h1>
            <p className="mt-2 text-muted">It may have been revoked, expired, or typed incorrectly.</p>
            <Link to="/" className="btn btn-primary mt-6 inline-flex">Go to Kept</Link>
          </div>
        )}

        {state === "error" && (
          <div className="anim-rise mx-auto mt-16 max-w-[46ch] text-center">
            <div className="mx-auto mb-5 grid size-14 place-items-center rounded-2xl border border-line bg-surface-2 text-muted"><Icon name="wifioff" size={24} /></div>
            <h1 className="text-[20px] font-[650] tracking-[-0.02em]">Couldn’t load this page</h1>
            <p className="mt-2 text-muted">Check your connection and reload.</p>
            <button className="btn btn-primary mt-6" onClick={() => location.reload()}>Reload</button>
          </div>
        )}

        {state === "ready" && meta && bundle && (
          <div className="anim-rise">
            <div className="mb-8">
              <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted">
                <span className="flex h-[26px] items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 text-ink">
                  {meta.kind === "group"
                    ? <><Icon name="folder" size={13} />Collection · {bundle.snippets.length} snippet{bundle.snippets.length === 1 ? "" : "s"}</>
                    : <><LangIcon lang={bundle.snippets[0]?.language ?? "Other"} size={10} />{bundle.snippets[0]?.language}</>}
                </span>
                Shared by {meta.owner_name} · {timeAgo(meta.created_at)} · {meta.expires_at ? `Link ${expiryLabel(meta.expires_at)}` : "Link never expires"}
              </div>
              <h1 className="mt-4 text-[32px] font-bold leading-[1.1] tracking-[-0.04em]">{meta.title}</h1>
            </div>

            <div className="space-y-10">
              {bundle.snippets.map((s, i) => <SharedItem key={s.id} s={s} index={i} showIndex={meta.kind === "group"} />)}
            </div>

            <div className="mt-12 flex flex-wrap items-center gap-3.5 rounded-2xl border border-line bg-surface p-5">
              <div className="min-w-[200px] flex-1">
                <strong className="font-[650]">Keep your own snippets</strong>
                <div className="text-[13px] text-muted">Kept is a private, searchable home for the code you reuse.</div>
              </div>
              <Link to="/login" className="btn btn-primary">Create a free account</Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function SharedItem({ s, index, showIndex }: { s: SharedSnippet; index: number; showIndex: boolean }) {
  const images = s.images.map((im) => ({ id: im.id, data: im.data, w: im.w, h: im.h }));
  const page = isPage(s.language);
  // For a page the images live inline in its text, so the gallery only shows the leftovers.
  const used = new Set(noteImageIds(s.notes));
  const gallery = page ? images.filter((im) => !used.has(im.id)) : images;

  return (
    <article className="anim-rise" style={{ animationDelay: `${Math.min(index, 12) * 30}ms` }}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {showIndex && <span className="grid size-7 shrink-0 place-items-center rounded-lg border border-line bg-surface-2 font-mono text-[12.5px] font-semibold text-muted tabular-nums">{index + 1}</span>}
        {showIndex ? <h2 className="min-w-0 flex-1 break-words text-[20px] font-[650] tracking-[-0.02em]">{s.title || "Untitled"}</h2> : <span className="flex-1" />}
        {showIndex && <span className="inline-flex h-[26px] items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 text-[12.5px]">
          <LangIcon lang={s.language} size={10} />{s.language}
        </span>}
        <CopyMenu snippet={s} />
      </div>

      {s.tags.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-x-2.5 gap-y-1 text-[13px] text-muted">
          {s.tags.map((t) => <span key={t}>#{t}</span>)}
        </div>
      )}

      {s.description && <p className="mt-3 max-w-[70ch] break-words text-[15px] text-muted">{s.description}</p>}

      {page ? (
        hasNoteText(s.notes) && (
          <div className="mt-5 rounded-card border border-line bg-surface px-5 py-6 sm:px-7 sm:py-7">
            <NoteView html={s.notes} images={images} className="note-page" />
          </div>
        )
      ) : (
        <>
          {hasNoteText(s.notes) && (
            <div className="mt-4 rounded-card border border-line bg-surface p-4 text-muted">
              <span className="label-caps mb-1 block">Notes</span>
              <NoteView html={s.notes} images={images} />
            </div>
          )}

          <div className="mt-4">
            <CodeBlock code={s.code} lang={s.language} title={s.language} />
          </div>
        </>
      )}

      {gallery.length > 0 && (
        <div className="mt-4">
          <ImageGallery images={gallery} hint={`${gallery.length} image${gallery.length === 1 ? "" : "s"}`} />
        </div>
      )}
    </article>
  );
}
