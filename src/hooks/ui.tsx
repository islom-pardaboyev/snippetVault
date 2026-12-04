import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { ThemeMode } from "../lib/types";
import { Icon } from "../components/Icon";

/* ---------- online status ---------- */
export function useOnline() {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, []);
  return online;
}

/* ---------- theme ---------- */
const THEME_KEY = "sv:theme";
const LIGHT_BG = "#f8f7f3";
const DARK_BG = "#100e0b";

interface ThemeCtx { theme: ThemeMode; setTheme(t: ThemeMode): void; isLight: boolean; toggle(): void; }
const ThemeContext = createContext<ThemeCtx | null>(null);

const systemLight = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-color-scheme: light)").matches;

function readTheme(): ThemeMode {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === "light" || t === "dark" || t === "system" ? t : "system";
  } catch { return "system"; }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(readTheme);
  const [systemIsLight, setSystemIsLight] = useState(systemLight);
  const isLight = theme === "light" || (theme === "system" && systemIsLight);

  /* Follow the OS only while the theme is "system". */
  useEffect(() => {
    const mq = matchMedia("(prefers-color-scheme: light)");
    const onChange = () => setSystemIsLight(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  /* Cross-fade real switches (not the first paint): hold `.theme-anim` on <html> briefly. */
  const firstApply = useRef(true);
  const animTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(animTimer.current), []);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = isLight ? "light" : "dark";
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", isLight ? LIGHT_BG : DARK_BG);
    try { localStorage.setItem(THEME_KEY, theme); } catch { /* private mode */ }
    if (firstApply.current) firstApply.current = false;
    else {
      root.classList.add("theme-anim");
      window.clearTimeout(animTimer.current);
      animTimer.current = window.setTimeout(() => root.classList.remove("theme-anim"), 380);
    }
  }, [theme, isLight]);

  const setTheme = useCallback((t: ThemeMode) => setThemeState(t), []);
  const toggle = useCallback(() => setThemeState(isLight ? "dark" : "light"), [isLight]);
  const value = useMemo<ThemeCtx>(() => ({ theme, setTheme, isLight, toggle }), [theme, setTheme, isLight, toggle]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
export function useTheme() {
  const c = useContext(ThemeContext);
  if (!c) throw new Error("ThemeProvider missing");
  return c;
}

/* ---------- toasts ----------
   Four kinds, as in the design: success, error, info and warning. Each shows an icon tile, a title,
   an optional line of detail, an optional action (Undo…) and a bar that drains until it closes.
   `kind: "err"` is the older spelling of "error" and still works. */
export type ToastKind = "success" | "error" | "info" | "warning";
interface ToastOpts { kind?: ToastKind | "err"; desc?: string; action?: { label: string; run(): void }; ms?: number }
interface ToastItem { id: number; title: string; desc?: string; kind: ToastKind; action?: ToastOpts["action"]; ms: number }
interface ToastCtx { toast(msg: string, opts?: ToastOpts): void; }
const ToastContext = createContext<ToastCtx | null>(null);

const TOAST_LOOK: Record<ToastKind, { icon: "ok" | "alert" | "info" | "warning"; tile: string; bar: string }> = {
  success: { icon: "ok", tile: "bg-ok-soft text-ok", bar: "bg-ok" },
  error: { icon: "alert", tile: "bg-danger-soft text-danger-text", bar: "bg-danger" },
  info: { icon: "info", tile: "bg-info-soft text-info", bar: "bg-info" },
  warning: { icon: "warning", tile: "bg-warn-soft text-warn", bar: "bg-warn" },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);
  const timers = useRef(new Set<number>());

  const dismiss = useCallback((id: number) => setItems((l) => l.filter((t) => t.id !== id)), []);
  const toast = useCallback<ToastCtx["toast"]>((msg, opts = {}) => {
    const id = ++seq.current;
    const kind: ToastKind = opts.kind === "err" ? "error" : opts.kind ?? (opts.action ? "info" : "success");
    const ms = opts.ms ?? (opts.action ? 6000 : 4200);
    setItems((l) => [...l.slice(-3), { id, title: msg, desc: opts.desc, kind, action: opts.action, ms }]);
    const timer = window.setTimeout(() => { timers.current.delete(timer); dismiss(id); }, ms);
    timers.current.add(timer);
  }, [dismiss]);

  // Clear every pending auto-dismiss when the provider unmounts.
  useEffect(() => {
    const pending = timers.current;
    return () => { pending.forEach((t) => window.clearTimeout(t)); pending.clear(); };
  }, []);

  const value = useMemo(() => ({ toast }), [toast]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div role="status" aria-live="polite"
        className="pointer-events-none fixed right-5 bottom-[calc(84px+var(--inset-bottom))] z-[100] flex w-[min(370px,calc(100vw-40px))] flex-col gap-2.5 desk:bottom-5">
        {items.map((t) => {
          const look = TOAST_LOOK[t.kind];
          return (
            <div key={t.id} className="pointer-events-auto relative overflow-hidden rounded-[14px] border border-line-strong bg-surface shadow-float [animation:toastIn_.32s_var(--ease-spring)_both]">
              <div className="flex items-start gap-3 py-3 pl-3 pr-2.5">
                <span className={`grid size-[30px] shrink-0 place-items-center rounded-[9px] ${look.tile}`}><Icon name={look.icon} size={16} /></span>
                <div className="min-w-0 flex-1 pt-[5px]">
                  <p className="text-[13.5px] font-semibold leading-tight text-ink">{t.title}</p>
                  {t.desc && <p className="mt-1 text-[13px] leading-snug text-muted">{t.desc}</p>}
                </div>
                {t.action && (
                  <button className="btn btn-sm mt-px" onClick={() => { t.action!.run(); dismiss(t.id); }}>{t.action.label}</button>
                )}
                <button aria-label="Dismiss" onClick={() => dismiss(t.id)}
                  className="grid size-[30px] shrink-0 place-items-center rounded-lg text-faint transition hover:bg-surface-2 hover:text-ink">
                  <Icon name="x" size={15} />
                </button>
              </div>
              <span className={`absolute inset-x-0 bottom-0 h-[3px] origin-left opacity-80 ${look.bar}`}
                style={{ animation: `drain ${t.ms}ms linear both` }} />
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
export function useToast() {
  const c = useContext(ToastContext);
  if (!c) throw new Error("ToastProvider missing");
  return c.toast;
}

/* ---------- PWA install (desktop and browser menus) ---------- */
interface BIPEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }>; }
// Captured at module load so the event isn't missed by components that mount later.
let deferred: BIPEvent | null = null;
let installedFlag = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e as BIPEvent; emit(); });
  window.addEventListener("appinstalled", () => { deferred = null; installedFlag = true; emit(); });
}
const subscribe = (cb: () => void) => { subs.add(cb); return () => { subs.delete(cb); }; };

const isIOS = () =>
  typeof navigator !== "undefined" &&
  (/iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

/** True when the page is the installed app rather than a browser tab. */
const isStandalone = () =>
  matchMedia("(display-mode: standalone), (display-mode: minimal-ui), (display-mode: fullscreen)").matches ||
  (typeof navigator !== "undefined" && (navigator as Navigator & { standalone?: boolean }).standalone === true);

export function useInstall() {
  const evt = useSyncExternalStore(subscribe, () => deferred, () => null);
  const installed = useSyncExternalStore(subscribe, () => installedFlag || isStandalone(), () => false);
  const install = useCallback(async () => {
    if (!deferred) return;
    const e = deferred;
    await e.prompt();
    await e.userChoice;
    deferred = null;
    emit();
  }, []);
  return { canInstall: !!evt && !installed, installed, install, ios: isIOS() && !installed };
}
