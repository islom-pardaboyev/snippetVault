import { useMemo, type ReactNode } from "react";
import { highlightLines } from "../lib/highlight";
import { usePrefs } from "../hooks/prefs";

/** Highlighted code with the reader's own preferences: font size, line numbers and wrapping. */
export function CodeLines({ code, lang, wrap, max, numbers, size }: { code: string; lang: string; wrap?: boolean; max?: number; numbers?: boolean; size?: number }) {
  const [prefs] = usePrefs();
  const doWrap = wrap ?? prefs.wrap;
  const showNums = numbers ?? prefs.lineNumbers;
  const lines = useMemo(() => {
    const l = highlightLines(code || " ", lang);
    return max ? l.slice(0, max) : l;
  }, [code, lang, max]);
  return (
    <div className={`overflow-x-auto py-3.5 font-mono leading-[1.7] text-[var(--t-text)] ${doWrap ? "whitespace-pre-wrap break-words" : "whitespace-pre"}`}
      style={{ tabSize: 2, fontSize: size ?? prefs.codeSize }}>
      {lines.map((html, i) => (
        <div key={i} className="flex">
          {showNums && <span className="w-10 shrink-0 select-none pr-3.5 text-right text-faint">{i + 1}</span>}
          <span className={`flex-1 pr-[18px] ${showNums ? "" : "pl-[18px]"}`} dangerouslySetInnerHTML={{ __html: html || " " }} />
        </div>
      ))}
    </div>
  );
}

/** A code card: filename header with actions, then the code on the code surface. */
export function CodeBlock({ code, lang, wrap, title, actions, bare, numbers }: { code: string; lang: string; wrap?: boolean; title?: string; actions?: ReactNode; bare?: boolean; numbers?: boolean }) {
  return (
    <div className={`min-w-0 bg-code ${bare ? "" : "overflow-hidden rounded-[14px] border border-line"}`}>
      <div className={`flex min-h-11 items-center gap-2 border-b border-line bg-surface px-3.5 py-1.5 text-[12.5px] text-muted ${bare ? "sticky top-0 z-10" : ""}`}>
        <span className="min-w-0 truncate font-mono">{title ?? lang}</span>
        <span className="ml-auto flex shrink-0 items-center gap-1.5">{actions}</span>
      </div>
      <CodeLines code={code} lang={lang} wrap={wrap} numbers={numbers} />
    </div>
  );
}
