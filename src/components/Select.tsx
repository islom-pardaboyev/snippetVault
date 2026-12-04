import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Icon } from "./Icon";

interface Option { value: string; label: string; icon?: ReactNode; hint?: string; }

interface Props {
  value: string;
  onChange(v: string): void;
  options: Option[];
  ariaLabel: string;
  className?: string;
  align?: "left" | "right";
  prefix?: ReactNode;
  buttonClass?: string;
}

/** Fully styled dropdown (no native <select>), keyboard accessible. */
export function Select({ value, onChange, options, ariaLabel, className = "", align = "left", prefix, buttonClass = "" }: Props) {
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const id = useId();
  const current = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    setIdx(Math.max(0, options.findIndex((o) => o.value === value)));
    const away = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [open, options, value]);

  useEffect(() => {
    if (open) list.current?.querySelector<HTMLElement>(`[data-i="${idx}"]`)?.scrollIntoView({ block: "nearest" });
  }, [idx, open]);

  const pick = (v: string) => { setOpen(false); onChange(v); root.current?.querySelector("button")?.focus(); };

  const onKey = (e: React.KeyboardEvent) => {
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); setOpen(true); }
      return;
    }
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setOpen(false); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => Math.min(i + 1, options.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
    else if (e.key === "Home") { e.preventDefault(); setIdx(0); }
    else if (e.key === "End") { e.preventDefault(); setIdx(options.length - 1); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(options[idx].value); }
    else if (e.key === "Tab") setOpen(false);
  };

  return (
    <div ref={root} className={`relative ${className}`} onKeyDown={onKey}>
      <button type="button" aria-label={ariaLabel} aria-haspopup="listbox" aria-expanded={open} aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className={`flex h-[38px] w-full items-center gap-2 rounded-[10px] border bg-surface px-3 text-left text-[13.5px] font-medium text-ink outline-none transition ${open ? "border-accent shadow-[0_0_0_3px_var(--accent-ring)]" : "border-line-strong hover:bg-surface-2"} ${buttonClass}`}>
        {prefix}
        {current?.icon}
        <span className="min-w-0 flex-1 truncate">{current?.label ?? "Select…"}</span>
        <Icon name="chevron" size={15} className={`text-faint transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div ref={list} id={id} role="listbox" aria-label={ariaLabel}
          className={`menu absolute top-full z-50 mt-1.5 max-h-[320px] w-max min-w-full max-w-[min(320px,calc(100vw-32px))] overflow-y-auto [animation:scaleIn_.18s_both] ${align === "right" ? "right-0 origin-top-right" : "left-0 origin-top-left"}`}>
          {options.map((o, i) => (
            <button type="button" key={o.value} role="option" aria-selected={o.value === value} data-i={i}
              onMouseMove={() => setIdx(i)} onClick={() => pick(o.value)}
              className={`flex h-9 w-full items-center gap-2.5 rounded-[9px] px-2.5 text-left text-[13.5px] ${i === idx ? "bg-surface-2 text-ink" : "text-muted"} ${o.value === value ? "font-semibold text-ink" : "font-medium"}`}>
              {o.icon}
              <span className="flex-1 truncate">{o.label}</span>
              {o.hint && <span className="text-xs text-faint">{o.hint}</span>}
              {o.value === value && <Icon name="check" size={15} className="text-accent" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
