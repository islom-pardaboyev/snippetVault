import { langColor } from "../lib/utils";

/** A language is marked by its coloured dot, as in the Kept design. `size` is the box it sits in. */
export function LangIcon({ lang, size = 18, className = "" }: { lang: string; size?: number; className?: string }) {
  const dot = Math.max(7, Math.round(size * 0.45));
  return (
    <span aria-hidden="true" className={`grid shrink-0 place-items-center ${className}`} style={{ width: size, height: size }}>
      <span className="rounded-full" style={{ width: dot, height: dot, background: langColor(lang) }} />
    </span>
  );
}
