import { useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "./Icon";
import { useToast } from "../hooks/ui";
import { copyText, isPage, titleAndCode, toHtml, toMarkdown } from "../lib/utils";
import { noteText } from "../lib/note";
import { copyImage, downloadBlob, renderSnippetPng } from "../lib/codeImage";

interface Copyable { code: string; language: string; title: string; notes?: string; }

interface Props {
  snippet: Copyable;
  /** Override the primary "Copy code" action (e.g. to handle template variables). */
  onRawCopy?: () => void;
  compact?: boolean;
  className?: string;
}

const pngName = (title: string) =>
  (title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "snippet") + ".png";

/** Split button: copies the code, with a caret that reveals more formats and "save as image". */
export function CopyMenu({ snippet, onRawCopy, compact = false, className = "" }: Props) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const flash = useRef(0);
  useEffect(() => () => window.clearTimeout(flash.current), []);
  const markCopied = () => { setCopied(true); window.clearTimeout(flash.current); flash.current = window.setTimeout(() => setCopied(false), 1600); };
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", key); };
  }, [open]);

  const copy = async (text: string, msg: string) => {
    setOpen(false);
    if (await copyText(text)) { toast(msg); markCopied(); }
    else toast("Couldn't access the clipboard", { kind: "error", desc: "Select the code and copy it by hand." });
  };

  const page = isPage(snippet.language);
  const raw = () => { setOpen(false); if (onRawCopy) { onRawCopy(); markCopied(); } else void copy(page ? noteText(snippet.notes) : snippet.code, "Copied to clipboard"); };

  const image = async (mode: "copy" | "download") => {
    setOpen(false);
    setBusy(true);
    try {
      const blob = await renderSnippetPng({ code: snippet.code, lang: snippet.language, title: snippet.title });
      if (mode === "download" || !(await copyImage(blob))) {
        downloadBlob(pngName(snippet.title), blob);
        toast("Image saved");
      } else {
        toast("Image copied");
      }
    } catch {
      toast("Couldn't render the image", { kind: "error" });
    } finally {
      setBusy(false);
    }
  };

  const pad = compact ? "!h-8 !px-3 !text-[13px]" : "";
  const caretPad = compact ? "!h-8 !px-1.5" : "!px-1.5";

  const items: Array<{ icon: IconName; label: string; hint?: string; run(): void }> = [
    { icon: "copy", label: page ? "Copy page text" : "Copy code", hint: "raw", run: raw },
    { icon: "code", label: "Copy as Markdown", run: () => copy(toMarkdown(snippet), "Copied as Markdown") },
    { icon: "code", label: "Copy as HTML", run: () => copy(toHtml(snippet), "Copied as HTML") },
    { icon: "copy", label: page ? "Copy title + page" : "Copy title + code", run: () => copy(titleAndCode(snippet), "Copied with title") },
  ];

  return (
    <div ref={root} className={`relative inline-flex ${className}`}>
      <button type="button" onClick={raw} className={`btn grow rounded-r-none border-0 pl-4 pr-3.5 text-accent-ink transition-colors duration-200 ${copied ? "bg-ok hover:bg-ok" : "bg-accent hover:bg-accent-hover"} ${pad}`}>
        <Icon name={copied ? "check" : "copy"} size={16} /> {copied ? "Copied" : compact ? "Copy" : "Copy code"}
      </button>
      <button type="button" aria-label="More copy options" aria-haspopup="menu" aria-expanded={open}
        onClick={() => setOpen((o) => !o)} disabled={busy}
        className={`btn w-[34px] rounded-l-none border-0 border-l border-l-accent-ink/20 px-0 text-accent-ink ${copied ? "bg-ok hover:bg-ok" : "bg-accent hover:bg-accent-hover"} ${caretPad}`}>
        <Icon name={busy ? "refresh" : "chevron"} size={14} className={busy ? "anim-spin" : ""} />
      </button>

      {open && (
        <div role="menu" className="menu absolute left-0 top-[calc(100%+6px)] z-40 w-[250px] origin-top-left text-left [animation:scaleIn_.18s_both]">
          <div className="label-caps px-2.5 pb-1 pt-1.5">Copy</div>
          {items.map((it) => (
            <MenuItem key={it.label} icon={it.icon} label={it.label} hint={it.hint} run={it.run} />
          ))}
          {/* A page has no code to render, so the "save as image" tools are for code snippets only. */}
          {!page && (
            <>
              <div className="m-1.5 h-px bg-line" />
              <div className="label-caps px-2.5 pb-1 pt-0.5">Image</div>
              <MenuItem icon="image" label="Copy as image" run={() => image("copy")} />
              <MenuItem icon="download" label="Save as image (PNG)" run={() => image("download")} />
            </>
          )}
        </div>
      )}
    </div>
  );
}

function MenuItem({ icon, label, hint, run }: { icon: IconName; label: string; hint?: string; run(): void }) {
  return (
    <button type="button" role="menuitem" onClick={run}
      className="menu-item">
      <Icon name={icon} size={15} />
      <span className="flex-1">{label}</span>
      {hint && <span className="text-[10.5px] uppercase tracking-[.05em] text-faint">{hint}</span>}
    </button>
  );
}
