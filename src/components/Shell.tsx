import { useEffect, useMemo, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Icon, type IconName } from "./Icon";
import { LogoMark } from "./Logo";
import { CommandPalette } from "./CommandPalette";
import { Avatar, accountName } from "./Avatar";
import { useSnippets } from "../hooks/snippets";
import { useVault } from "../hooks/vault";
import { useAuth } from "../hooks/auth";
import { useModal } from "./Modal";
import { useOnline, useTheme, useToast } from "../hooks/ui";
import { LANGUAGES, langColor } from "../lib/utils";
import { recentSearches, pushRecentSearch, clearRecentSearches } from "../lib/search";

const SYNC_LABEL = { synced: "Synced", syncing: "Syncing…", offline: "Offline" } as const;
const SYNC_DOT = { synced: "bg-ok", syncing: "bg-info anim-pop [animation-iteration-count:infinite] [animation-duration:1s]", offline: "bg-warn" } as const;

/* Sections that live behind "More" on phones. */
const MORE_PATHS = ["/vault", "/shared", "/trash", "/insights", "/settings", "/admin"];

export function Shell() {
  const nav = useNavigate();
  const { verified, resendVerification, email: accountEmail, user, logout } = useAuth();
  const { confirm } = useModal();
  const [verifyHidden, setVerifyHidden] = useState(false);
  const loc = useLocation();
  const online = useOnline();
  const { snippets, trashed, sync, groups: allGroupNames, groupMeta, save } = useSnippets();
  const { items: vaultItems, status: vaultStatus, available: vaultAvailable } = useVault();
  const [dropOn, setDropOn] = useState<string | null>(null);
  const toast = useToast();
  const { isLight, toggle: toggleTheme } = useTheme();
  const [params, setParams] = useSearchParams();
  const [palette, setPalette] = useState(false);
  const [more, setMore] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const [recent, setRecent] = useState<string[]>(() => recentSearches());
  const [searchFocus, setSearchFocus] = useState(false);

  const q = params.get("q") ?? "";
  const onSearch = (v: string) => {
    const isLibrary = loc.pathname === "/" || loc.pathname.startsWith("/lang/") || loc.pathname.startsWith("/tag/") || loc.pathname.startsWith("/group/") || loc.pathname === "/favorites";
    if (isLibrary) setParams(v ? { q: v } : {}, { replace: true });
    else nav(v ? `/?q=${encodeURIComponent(v)}` : "/");
  };

  /* the "More" sheet closes on navigation and on Escape */
  useEffect(() => { setMore(false); }, [loc.pathname]);
  useEffect(() => {
    if (!more) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMore(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [more]);

  /* global shortcuts */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette((p) => !p); return; }
      const t = e.target as HTMLElement;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "/") { e.preventDefault(); searchRef.current?.focus(); }
      else if (e.key.toLowerCase() === "n") { e.preventDefault(); nav("/new"); }
      else if (e.key.toLowerCase() === "d") { e.preventDefault(); toggleTheme(); toast(isLight ? "Dark mode" : "Light mode"); }
    };
    const onPaste = (e: ClipboardEvent) => {
      const t = e.target as HTMLElement;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable || t.closest?.(".cm-editor")) return;
      if (document.querySelector("dialog[open]")) return;
      const text = e.clipboardData?.getData("text/plain") ?? "";
      if (text.trim().length < 3) return;
      e.preventDefault();
      nav("/new", { state: { code: text } });
      toast("Pasted into a new snippet", { kind: "info" });
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("paste", onPaste);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("paste", onPaste); };
  }, [nav, toast, toggleTheme, isLight]);

  const { langs, tags, groups } = useMemo(() => {
    const lc: Record<string, number> = {}, tc: Record<string, number> = {}, gc: Record<string, number> = {};
    snippets.forEach((s) => { if (s.group) gc[s.group] = (gc[s.group] ?? 0) + 1; lc[s.language] = (lc[s.language] ?? 0) + 1; s.tags.forEach((t) => (tc[t] = (tc[t] ?? 0) + 1)); });
    const langs = Object.entries(lc).sort((a, b) => b[1] - a[1] || LANGUAGES.indexOf(a[0] as never) - LANGUAGES.indexOf(b[0] as never));
    const tags = Object.entries(tc).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const groups = allGroupNames.map((g) => [g, gc[g] ?? 0] as [string, number]);
    return { langs, tags, groups };
  }, [snippets, allGroupNames]);
  const favs = snippets.filter((s) => s.favorite).length;
  const sharedCount = snippets.filter((s) => s.share_token).length + Object.values(groupMeta).filter((m) => m.share_token).length;
  const moreActive = MORE_PATHS.some((p) => loc.pathname === p || loc.pathname.startsWith(`${p}/`));
  const vaultCount: string | number = vaultStatus === "unlocked" ? vaultItems.length : "";

  const name = accountName(user?.displayName, accountEmail);
  const signOut = async () => {
    if (await confirm({ title: "Sign out of Kept?", description: "Your snippets stay synced to your account. Sign in again any time to pick up where you left off.", confirmLabel: "Sign out", icon: "logout" })) logout();
  };

  const NAV: { to: string; label: string; icon: IconName; count?: number | string; end?: boolean; show?: boolean }[] = [
    { to: "/", label: "All snippets", icon: "library", count: snippets.length, end: true },
    { to: "/favorites", label: "Favorites", icon: "star", count: favs },
    { to: "/groups", label: "Collections", icon: "folder", count: allGroupNames.length },
    { to: "/vault", label: "Vault", icon: "shield", count: vaultCount, show: vaultAvailable },
    { to: "/shared", label: "Shared links", icon: "link", count: sharedCount || "" },
    { to: "/insights", label: "Insights", icon: "chart" },
    { to: "/trash", label: "Trash", icon: "trash", count: trashed.length || "" },
    { to: "/settings", label: "Settings", icon: "settings" },
  ];
  const navCls = ({ isActive }: { isActive: boolean }) =>
    `flex h-[34px] w-full items-center gap-2.5 rounded-[9px] px-2.5 text-left text-[13.5px] font-medium transition-colors hover:bg-surface-2 hover:text-ink ${isActive ? "bg-surface-2 text-ink" : "text-muted"}`;
  const libraryActive = loc.pathname === "/" || loc.pathname.startsWith("/s/") || loc.pathname === "/new";

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-[252px] shrink-0 flex-col gap-[18px] overflow-y-auto overscroll-contain border-r border-line bg-surface px-3 py-4 desk:flex">
        <NavLink to="/" aria-label="Kept home" className="flex items-center gap-2.5 px-1.5 py-0.5">
          <LogoMark size={30} />
          <span className="text-[18px] font-bold tracking-[-0.03em]">Kept</span>
        </NavLink>
        <button onClick={() => nav("/new")} className="btn btn-primary justify-start px-3">
          <Icon name="plus" size={16} /><span className="flex-1 text-left">New snippet</span>
          <span className="rounded-[5px] bg-accent-ink/15 px-1.5 font-mono text-[11px]">N</span>
        </button>
        <nav className="flex flex-col gap-0.5" aria-label="Sections">
          {NAV.filter((n) => n.show !== false).map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end}
              className={(s) => navCls({ isActive: s.isActive || (n.to === "/" && libraryActive) || (n.to === "/groups" && loc.pathname.startsWith("/group/")) || (n.to === "/settings" && loc.pathname === "/admin") })}>
              <Icon name={n.icon} size={16} /><span className="flex-1">{n.label}</span>
              {n.count !== undefined && n.count !== "" && <Count n={n.count} />}
            </NavLink>
          ))}
        </nav>
        {groups.length > 0 && (
          <div className="flex flex-col gap-0.5">
            <SideTitle>Collections</SideTitle>
            {groups.map(([g, n]) => {
              const m = groupMeta[g] ?? {};
              return (
                <NavLink key={g} to={`/group/${encodeURIComponent(g)}`}
                  onDragOver={(e) => { if (e.dataTransfer.types.includes("text/x-snippet-id")) { e.preventDefault(); setDropOn(g); } }}
                  onDragLeave={() => setDropOn((d) => (d === g ? null : d))}
                  onDrop={(e) => {
                    e.preventDefault(); setDropOn(null);
                    const sn = snippets.find((x) => x.id === e.dataTransfer.getData("text/x-snippet-id"));
                    if (sn && sn.group !== g) { save({ ...sn, group: g, updated_at: new Date().toISOString() }); toast(`Moved to ${g}`); }
                  }}
                  className={(s) => `${navCls(s)} !h-8 ${dropOn === g ? "!bg-accent-soft ring-2 ring-accent" : ""}`}>
                  <span className="size-2 rounded-[3px]" style={{ background: m.color || "var(--faint)" }} />
                  <span className="flex-1 truncate">{g}</span><Count n={n} />
                </NavLink>
              );
            })}
          </div>
        )}
        {langs.length > 0 && (
          <div className="flex flex-col gap-0.5">
            <SideTitle>Languages</SideTitle>
            {langs.map(([l, n]) => (
              <NavLink key={l} to={`/lang/${encodeURIComponent(l)}`} className={(s) => `${navCls(s)} !h-8`}>
                <span className="size-2 rounded-full" style={{ background: langColor(l) }} />
                <span className="flex-1 truncate">{l}</span><Count n={n} />
              </NavLink>
            ))}
          </div>
        )}
        {tags.length > 0 && (
          <div className="flex flex-col gap-2">
            <SideTitle>Tags</SideTitle>
            <div className="flex flex-wrap gap-1.5 px-1.5">
              {tags.slice(0, 10).map(([t]) => (
                <NavLink key={t} to={`/tag/${encodeURIComponent(t)}`}
                  className={({ isActive }) => `inline-flex h-[26px] items-center rounded-full border px-[9px] text-[12.5px] transition hover:border-line-strong hover:text-ink ${isActive ? "border-accent bg-accent-soft text-ink" : "border-line text-muted"}`}>
                  #{t}
                </NavLink>
              ))}
            </div>
          </div>
        )}
        <div className="mt-auto flex items-center gap-2.5 rounded-xl border border-line p-2.5">
          <Avatar src={user?.photoURL} name={name} size={32} />
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-[13px] font-semibold">{name}</span>
            <span className="truncate text-[12px] text-faint">{accountEmail ?? "Demo mode"}</span>
          </div>
          <button onClick={signOut} title="Sign out" aria-label="Sign out"
            className="grid size-[30px] place-items-center rounded-lg text-faint transition hover:bg-surface-2 hover:text-ink">
            <Icon name="logout" size={15} />
          </button>
        </div>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col">
        {!verified && !verifyHidden && (
          <div className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1.5 border-b border-line bg-info-soft px-4 py-[9px] text-center text-[13px]">
            <Icon name="mail" size={15} className="text-info" />
            <span>Confirm your email — we sent a link to <strong className="font-semibold">{accountEmail}</strong>.</span>
            <button className="link-btn" onClick={() => resendVerification().then(() => toast("Verification email sent", { desc: `Check ${accountEmail} for the link.` }), () => toast("Couldn't send the email", { kind: "error", desc: "Try again in a minute." }))}>Resend</button>
            <button className="font-semibold text-muted transition hover:text-ink" onClick={() => setVerifyHidden(true)}>Dismiss</button>
          </div>
        )}
        <header className="sticky top-0 z-20 flex items-center gap-2.5 border-b border-line bg-bg px-3.5 pb-2.5 pt-[calc(10px+var(--inset-top))] desk:px-6 desk:py-3">
          <NavLink to="/" aria-label="Kept home" className="desk:hidden"><LogoMark size={32} /></NavLink>
          <label className="relative min-w-0 max-w-[520px] flex-1">
            <span className="sr-only">Search snippets</span>
            <Icon name="search" size={16} className="absolute left-3 top-[10px] text-faint" />
            <input ref={searchRef} type="search" value={q} onChange={(e) => onSearch(e.target.value)}
              onFocus={() => setSearchFocus(true)}
              onBlur={() => { setSearchFocus(false); if (q.trim().length >= 2) setRecent(pushRecentSearch(q)); }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && q.trim().length >= 2) setRecent(pushRecentSearch(q));
                else if (e.key === "Escape") { setSearchFocus(false); e.currentTarget.blur(); }
              }}
              placeholder="Search snippets, tags, code…"
              className="h-9 w-full rounded-[10px] border border-line-strong bg-surface pl-[38px] pr-[70px] text-[13.5px] outline-none transition-[border-color,box-shadow] placeholder:text-faint focus:border-accent focus:shadow-[0_0_0_3px_var(--accent-ring)] [&::-webkit-search-cancel-button]:hidden" />
            {q && (
              <button type="button" aria-label="Clear search" onClick={() => onSearch("")}
                className="absolute right-9 top-1.5 grid size-6 place-items-center rounded-md bg-surface-2 text-muted hover:text-ink">
                <Icon name="x" size={13} />
              </button>
            )}
            <span className="kbd absolute right-2 top-2">/</span>
            {searchFocus && !q && recent.length > 0 && (
              <div className="menu anim-fade absolute left-0 right-0 top-[calc(100%+6px)] z-30 text-left">
                <div className="flex items-center justify-between px-2.5 pb-1 pt-1">
                  <span className="label-caps">Recent searches</span>
                  <button type="button" className="text-[11.5px] font-semibold text-faint hover:text-ink"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => { clearRecentSearches(); setRecent([]); }}>Clear</button>
                </div>
                {recent.map((r) => (
                  <button key={r} type="button" className="menu-item"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => { onSearch(r); setSearchFocus(false); }}>
                    <Icon name="clock" size={15} className="text-faint" />
                    <span className="min-w-0 flex-1 truncate">{r}</span>
                  </button>
                ))}
              </div>
            )}
          </label>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <button onClick={() => nav("/settings")} title={`Sync status: ${SYNC_LABEL[sync]}`} aria-label={`Sync status: ${SYNC_LABEL[sync]}`}
              className="flex h-[30px] items-center gap-[7px] rounded-full border border-line bg-surface px-2.5 text-[12.5px] text-muted">
              <span className={`size-[7px] rounded-full ${SYNC_DOT[sync]}`} />
              <span className="hidden desk:inline">{SYNC_LABEL[sync]}</span>
            </button>
            <button className="btn hidden h-9 gap-1.5 px-2.5 text-[12px] desk:inline-flex" aria-label="Command palette" title="Command palette (⌘K)" onClick={() => setPalette(true)}>
              <Icon name="command" size={15} /><span className="font-mono text-faint">K</span>
            </button>
            <button className="btn size-9 px-0" aria-label="Toggle theme" title="Toggle light / dark"
              onClick={() => { toggleTheme(); }}>
              <Icon name={isLight ? "moon" : "sun"} size={16} />
            </button>
          </div>
        </header>

        {!online && (
          <div className="px-3.5 pt-[18px] desk:px-6 desk:pt-7">
            <div role="status" className="anim-rise mx-auto flex max-w-[1200px] flex-wrap items-center gap-3 rounded-xl border border-warn bg-warn-soft px-3.5 py-3">
              <Icon name="wifioff" size={17} className="text-warn" />
              <div className="min-w-[200px] flex-1 text-[13.5px]"><strong className="font-semibold">You're offline.</strong>{" "}
                <span className="text-muted">Your changes are saved on this device and will sync when you reconnect.</span></div>
              <button className="btn btn-sm" onClick={() => { if (navigator.onLine) toast("Back online"); else toast("Still offline", { kind: "warning", desc: "We'll sync as soon as you reconnect." }); }}>Try again</button>
            </div>
          </div>
        )}

        <div className="min-w-0 flex-1 px-3.5 pb-[110px] pt-[18px] desk:px-6 desk:pb-16 desk:pt-7">
          <Outlet />
        </div>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-[35] grid grid-cols-5 border-t border-line bg-bg px-1.5 pb-[calc(8px+var(--inset-bottom))] pt-1.5 desk:hidden" aria-label="Primary">
        <MobTab to="/" icon="library" label="Library" end active={libraryActive} />
        <MobTab to="/favorites" icon="star" label="Favorites" />
        <button onClick={() => nav("/new")} aria-label="New snippet" className="grid place-items-center py-1">
          <span className="grid h-[38px] w-[50px] place-items-center rounded-xl bg-accent text-accent-ink transition active:scale-[.95]"><Icon name="plus" size={20} /></span>
        </button>
        <MobTab to="/groups" icon="folder" label="Collections" active={loc.pathname.startsWith("/group")} />
        <button onClick={() => setMore(true)} aria-label="More" aria-haspopup="dialog" aria-expanded={more}
          className={`flex min-h-12 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${moreActive ? "text-ink [&_svg]:text-accent" : "text-faint"}`}>
          <Icon name="more" size={19} /> More
        </button>
      </nav>

      {more && (
        <div className="fixed inset-0 z-[45] desk:hidden">
          <div className="anim-fade absolute inset-0 bg-[var(--scrim)]" onClick={() => setMore(false)} />
          <div role="dialog" aria-modal="true" aria-label="More"
            className="anim-sheet absolute inset-x-0 bottom-0 rounded-t-[22px] border-t border-line-strong bg-surface px-3 pb-[calc(16px+var(--inset-bottom))] pt-2.5 shadow-float">
            <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-line-strong" />
            <div className="flex items-center justify-between px-2.5 pb-1">
              <span className="label-caps">More</span>
              <button aria-label="Close" onClick={() => setMore(false)} className="grid size-[30px] place-items-center rounded-lg text-muted hover:bg-surface-2"><Icon name="x" size={15} /></button>
            </div>
            {NAV.slice(3).filter((n) => n.show !== false).map((n) => (
              <SheetRow key={n.to} icon={n.icon} label={n.label} count={n.count} onClick={() => nav(n.to)} />
            ))}
            <SheetRow icon="command" label="Command palette" onClick={() => { setMore(false); setPalette(true); }} />
          </div>
        </div>
      )}

      <CommandPalette open={palette} onClose={() => setPalette(false)} onSettings={() => nav("/settings")} />
    </div>
  );
}

const SideTitle = ({ children }: { children: React.ReactNode }) => (
  <span className="label-caps px-2.5 pb-1.5">{children}</span>
);
const Count = ({ n }: { n: number | string }) => <span className="font-mono text-[11.5px] tabular-nums text-faint">{n}</span>;

function MobTab({ to, icon, label, end, active }: { to: string; icon: IconName; label: string; end?: boolean; active?: boolean }) {
  return (
    <NavLink to={to} end={end}
      className={({ isActive }) => `flex min-h-12 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${isActive || active ? "text-ink [&_svg]:text-accent" : "text-faint"}`}>
      <Icon name={icon} size={19} /> {label}
    </NavLink>
  );
}

function SheetRow({ icon, label, count, onClick }: { icon: IconName; label: string; count?: number | string; onClick(): void }) {
  return (
    <button onClick={onClick} className="flex min-h-[50px] w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] font-semibold text-ink transition active:bg-surface-2">
      <Icon name={icon} size={19} className="text-accent" />
      <span className="flex-1">{label}</span>
      {count !== undefined && count !== "" && <Count n={count} />}
    </button>
  );
}
