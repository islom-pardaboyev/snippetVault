import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Icon, type IconName } from "../components/Icon";
import { Avatar, accountName } from "../components/Avatar";
import { PasscodeDots, PasscodePad } from "../components/PasscodePad";
import { PwMeter, passwordValid } from "../components/PwMeter";
import { useModal } from "../components/Modal";
import { useTheme, useInstall, useToast } from "../hooks/ui";
import { usePrefs, type Prefs } from "../hooks/prefs";
import { isAdminEmail, useAuth, authMessage } from "../hooks/auth";
import { useSnippets } from "../hooks/snippets";
import { useAppLock } from "../hooks/applock";
import { AUTOLOCK_OPTIONS, MAX_CODE_LEN, MIN_CODE_LEN, codeIssue } from "../lib/applock";
import { exportJson, parseImport, seedSnippets } from "../lib/utils";
import type { ThemeMode } from "../lib/types";

const THEMES: { id: ThemeMode; label: string; icon: IconName }[] = [
  { id: "system", label: "System", icon: "monitor" }, { id: "light", label: "Light", icon: "sun" }, { id: "dark", label: "Dark", icon: "moon" },
];
const SIZES = [12, 13, 14, 16] as const;
const SHORTCUTS: [string, string][] = [
  ["Command palette", "⌘ K"], ["Focus search", "/"], ["New snippet", "N"], ["Toggle dark / light", "D"], ["Copy code (detail)", "C"],
  ["Edit (detail)", "E"], ["Favorite (detail)", "F"], ["Run code (detail)", "R"], ["Run code (editor)", "⌘ ⇧ ↵"], ["Save (editor)", "⌘ ↵"], ["Go back", "Esc"],
];
const AUTO_SHORT: Record<number, string> = { 0: "Immediately", 60_000: "1 min", 300_000: "5 min", 1_800_000: "30 min", [-1]: "Never" };
const SYNC_DESC = {
  synced: "Everything is saved to your account and up to date on this device.",
  syncing: "Saving your latest changes to your account…",
  offline: "You're offline. Changes are kept on this device and sync when you reconnect.",
} as const;

export function Settings() {
  const { theme, setTheme } = useTheme();
  const [prefs, setPref] = usePrefs();
  const { email, user, logout, hasPassword, changePassword, displayName, updateName } = useAuth();
  const { snippets, saveMany, sync, purge } = useSnippets();
  const { canInstall, installed, install, ios } = useInstall();
  const { confirm } = useModal();
  const toast = useToast();
  const nav = useNavigate();
  const file = useRef<HTMLInputElement>(null);

  const name = accountName(displayName, email);
  const [profileName, setProfileName] = useState(displayName ?? "");
  useEffect(() => { setProfileName(displayName ?? ""); }, [displayName]);
  const viaGoogle = !!user?.providerData.some((p) => p.providerId === "google.com");

  const saveProfile = async () => {
    if (!profileName.trim()) return toast("Name can't be empty", { kind: "error", desc: "Enter the name you'd like to show." });
    try { await updateName(profileName.trim()); toast("Profile updated"); }
    catch (e) { toast("Couldn't update your profile", { kind: "error", desc: authMessage(e) }); }
  };

  const onImport = async (f?: File) => {
    if (!f) return;
    try {
      const list = parseImport(await f.text());
      if (!list.length) toast("Nothing to import", { kind: "warning", desc: "No snippets were found in that file." });
      else { await saveMany(list); toast(`Imported ${list.length} snippet${list.length > 1 ? "s" : ""}`); }
    } catch { toast("That file isn't a valid export", { kind: "error", desc: "Choose a JSON file exported from Kept." }); }
    if (file.current) file.current.value = "";
  };

  const toggles: { k: keyof Prefs; label: string; desc: string }[] = [
    { k: "lineNumbers", label: "Show line numbers", desc: "Easier to talk about specific lines." },
    { k: "wrap", label: "Wrap long lines", desc: "No sideways scrolling in the code view." },
    { k: "confirmDelete", label: "Ask before deleting", desc: "Show a confirmation before removing a snippet." },
  ];

  return (
    <div className="anim-rise mx-auto flex max-w-[760px] flex-col gap-[18px]">
      <div>
        <h1 className="text-[30px] font-bold leading-tight tracking-[-0.04em]">Settings</h1>
        <p className="mt-1 text-[13.5px] text-muted">Changes apply right away.</p>
      </div>

      <section className="panel flex flex-col gap-4">
        <h2 className="text-[15px] font-[650]">Profile</h2>
        <div className="flex flex-wrap items-center gap-4">
          <Avatar src={user?.photoURL} name={name} size={56} />
          <div className="grid min-w-[220px] flex-1 gap-3 [grid-template-columns:repeat(auto-fit,minmax(200px,1fr))]">
            <label className="flex flex-col gap-1.5"><span className="text-[13px] font-medium">Display name</span>
              <input className="field !h-10" value={profileName} onChange={(e) => setProfileName(e.target.value)} maxLength={60} placeholder="Your name" /></label>
            <label className="flex flex-col gap-1.5"><span className="text-[13px] font-medium">Email</span>
              <input className="field !h-10 cursor-not-allowed !border-line !bg-surface-2 text-muted" value={email ?? ""} disabled /></label>
          </div>
        </div>
        <div className="flex justify-end"><button className="btn btn-primary h-9" onClick={saveProfile}>Save profile</button></div>
      </section>

      <section className="panel flex flex-col gap-1">
        <h2 className="mb-2 text-[15px] font-[650]">Appearance &amp; editor</h2>
        <Row label="Theme" hint="Pick what's easier on your eyes." border>
          <Segmented>
            {THEMES.map((t) => (
              <SegBtn key={t.id} on={theme === t.id} onClick={() => setTheme(t.id)}><Icon name={t.icon} size={14} />{t.label}</SegBtn>
            ))}
          </Segmented>
        </Row>
        <Row label="Code font size" hint="Used when viewing snippets." border>
          <Segmented>
            {SIZES.map((s) => <SegBtn key={s} mono on={prefs.codeSize === s} onClick={() => setPref("codeSize", s)}>{s}</SegBtn>)}
          </Segmented>
        </Row>
        {toggles.map((t, i) => (
          <Row key={t.k} label={t.label} hint={t.desc} border={i < toggles.length - 1}>
            <Toggle label={t.label} on={!!prefs[t.k]} onChange={(v) => setPref(t.k, v as never)} />
          </Row>
        ))}
      </section>

      <section className="panel flex flex-wrap items-center gap-3.5">
        <span className={`grid size-10 place-items-center rounded-[11px] bg-surface-2 ${sync === "synced" ? "text-ok" : sync === "syncing" ? "text-info" : "text-warn"}`}>
          <Icon name="refresh" size={19} />
        </span>
        <div className="min-w-[200px] flex-1"><div className="font-semibold">Sync</div><div className="text-[13px] text-muted">{SYNC_DESC[sync]}</div></div>
        <button className="btn h-9" onClick={() => sync === "offline"
          ? toast("Still offline", { kind: "warning", desc: "We'll sync as soon as you reconnect." })
          : toast("Up to date", { desc: "Kept syncs in real time — there's nothing waiting." })}>
          <Icon name="refresh" size={15} className={sync === "syncing" ? "anim-spin" : ""} />Sync now
        </button>
      </section>

      <section className="panel flex flex-col gap-1">
        <h2 className="mb-2 text-[15px] font-[650]">Your data</h2>
        <Row label="Export" hint={`All ${snippets.length} snippet${snippets.length === 1 ? "" : "s"} as a JSON file.`} border>
          <button className="btn btn-md" onClick={() => { exportJson(snippets); toast("Export downloaded", { desc: "Keep it somewhere safe." }); }}><Icon name="download" size={14} />Export</button>
        </Row>
        <Row label="Import" hint="Restore from a Kept JSON file." border>
          <button className="btn btn-md" onClick={() => file.current?.click()}><Icon name="upload" size={14} />Import</button>
          <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => onImport(e.target.files?.[0])} />
        </Row>
        <Row label="Example snippets" hint="Add a starter set to your library." border>
          <button className="btn btn-md" onClick={async () => { await saveMany(seedSnippets()); toast("Examples added"); }}><Icon name="sparkles" size={14} />Add</button>
        </Row>
        <Row label="Install Kept" hint={installed ? "Already installed on this device." : canInstall ? "Use it like a native app, even offline." : ios ? "In Safari, tap Share → Add to Home Screen." : "Use your browser menu → Install app / Add to Home Screen."}>
          {canInstall && <button className="btn btn-md btn-primary" onClick={install}><Icon name="download" size={14} />Install</button>}
          {installed && <span className="rounded-full bg-ok-soft px-2 py-px text-[11.5px] font-semibold text-ok">Installed</span>}
        </Row>
      </section>

      <Security />

      <section className="panel flex flex-col gap-2">
        <h2 className="mb-1 text-[15px] font-[650]">Keyboard shortcuts</h2>
        <div className="grid gap-x-6 [grid-template-columns:repeat(auto-fit,minmax(220px,1fr))]">
          {SHORTCUTS.map(([l, k]) => (
            <div key={l} className="flex items-center justify-between border-b border-line py-2 text-[13.5px] text-muted">
              {l}<span className="rounded-[5px] border border-line-strong px-[7px] font-mono text-[11.5px] text-ink">{k}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="panel flex flex-col gap-1">
        <h2 className="mb-2 text-[15px] font-[650]">Account</h2>
        <Row label={name} hint={`${email ?? "Demo mode"} · ${viaGoogle ? "Signed in with Google" : "Email & password"}`} border={isAdminEmail(email) || hasPassword} />
        {isAdminEmail(email) && (
          <Row label="Admin" hint="Site administration (passcode required)." border={hasPassword}>
            <button className="btn btn-md" onClick={() => nav("/admin")}><Icon name="lock" size={14} />Open admin</button>
          </Row>
        )}
        {hasPassword && <PasswordRow changePassword={changePassword} />}
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border border-danger bg-danger-soft p-5">
        <DeleteAccount hasPassword={hasPassword} email={email} />
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border border-danger bg-danger-soft p-5">
        <h2 className="flex items-center gap-2 text-[15px] font-[650] text-danger-text"><Icon name="warning" size={16} />Danger zone</h2>
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-[200px] flex-1 text-[13.5px] text-muted">Deleting all snippets can't be undone. Export first if you're not sure.</div>
          <button className="btn h-9" onClick={async () => {
            if (await confirm({ title: "Sign out of Kept?", description: "Your snippets stay synced to your account. Sign in again any time.", confirmLabel: "Sign out", icon: "logout" })) logout();
          }}>Sign out</button>
          <button className="btn btn-danger-solid h-9" disabled={!snippets.length} onClick={async () => {
            if (!await confirm({ title: `Delete all ${snippets.length} snippets?`, description: "They're removed for good — they don't go to the Trash, and this can't be undone.", confirmLabel: "Delete all", danger: true })) return;
            purge(snippets.map((s) => s.id));
            toast("All snippets deleted", { kind: "error" });
          }}>Delete all snippets</button>
        </div>
      </section>
    </div>
  );
}

function PasswordRow({ changePassword }: { changePassword(cur: string, next: string): Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [err, setErr] = useState("");
  const toast = useToast();
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cur) return setErr("Enter your current password.");
    if (next.length < 8) return setErr("Your new password needs at least 8 characters.");
    try { await changePassword(cur, next); toast("Password updated"); setCur(""); setNext(""); setOpen(false); setErr(""); }
    catch (error) { setErr(authMessage(error)); }
  };
  return (
    <>
      <Row label="Password" hint="Change the password you sign in with.">
        <button className="btn btn-md" onClick={() => { setOpen((o) => !o); setErr(""); }}>{open ? "Cancel" : "Change"}</button>
      </Row>
      {open && (
        <form onSubmit={submit} className="anim-rise grid max-w-[420px] gap-2 pb-2" noValidate>
          <input type="password" autoComplete="current-password" placeholder="Current password" className="field !h-10" value={cur} onChange={(e) => setCur(e.target.value)} />
          <input type="password" autoComplete="new-password" placeholder="New password (8+ characters)" className="field !h-10" value={next} onChange={(e) => setNext(e.target.value)} />
          {next && <PwMeter pw={next} min={8} />}
          {err && <FieldError>{err}</FieldError>}
          <button className="btn btn-primary" disabled={!cur || !passwordValid(next)}>Update password</button>
        </form>
      )}
    </>
  );
}

function Security() {
  const { enabled, autoLockMs, enable, disable, changeCode, setAutoLock, lockNow } = useAppLock();
  const toast = useToast();
  const [mode, setMode] = useState<null | "on" | "change" | "off">(null);
  const [cur, setCur] = useState("");
  const [code, setCode] = useState("");
  const [confirmCode, setConfirm] = useState("");
  const [slot, setSlot] = useState(0);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  const clear = () => { setMode(null); setSlot(0); setCur(""); setCode(""); setConfirm(""); setNote(""); setBusy(false); };
  const open = (m: "on" | "change" | "off") => { setMode(mode === m ? null : m); setSlot(0); setCur(""); setCode(""); setConfirm(""); setNote(""); };

  /* Each mode is a short walk through the same keypad: current → new → confirm. No <input>, so a
     phone's keyboard never covers the keys. */
  const steps = mode === "change" ? ["cur", "new", "confirm"] : mode === "on" ? ["new", "confirm"] : ["cur"];
  const step = steps[Math.min(slot, steps.length - 1)] ?? "cur";
  const atLast = slot >= steps.length - 1;
  const value = step === "cur" ? cur : step === "new" ? code : confirmCode;
  const setValue = step === "cur" ? setCur : step === "new" ? setCode : setConfirm;
  const label = step === "cur" ? "Current code" : step === "new" ? "New code" : "Confirm new code";

  const run = async (fn: () => Promise<void>, ok: string, fail: string) => {
    setBusy(true);
    try { await fn(); toast(ok); clear(); }
    catch { setNote(fail); setBusy(false); }
  };

  const ready = value.length >= MIN_CODE_LEN;
  const mismatch = step === "confirm" && confirmCode.length > 0 && code !== confirmCode;
  const lastStepValid =
    mode === "on" ? !codeIssue(code, confirmCode)
    : mode === "change" ? !!cur && !codeIssue(code, confirmCode)
    : !codeIssue(cur);
  const blockedNow = busy || (atLast ? !lastStepValid : !ready);

  const advance = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (blockedNow) return;
    if (!atLast) { setSlot((s) => s + 1); return; }
    if (mode === "on") void run(() => enable(code), "App lock is on", "Couldn't turn on the app lock on this device.");
    else if (mode === "change") void run(() => changeCode(cur, code), "App code changed", "That current code is wrong.");
    else void run(() => disable(cur), "App lock is off", "That code is wrong.");
  };

  const hint = note || (mismatch ? "The two codes don't match." : ready ? "Looks good." : `Use at least ${MIN_CODE_LEN} digits.`);
  const bad = !!note || mismatch;

  return (
    <section className="panel flex flex-col gap-2.5">
      <h2 className="text-[15px] font-[650]">Security</h2>
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-[180px] flex-1">
          <div className="flex items-center gap-2 font-medium">App lock
            {enabled && <span className="rounded-full bg-ok-soft px-2 py-px text-[11.5px] font-semibold text-ok">On</span>}</div>
          <div className="text-[13px] text-muted">{enabled ? "A code is required to open Kept on this device." : "Require a code to open Kept on this device."}</div>
        </div>
        {enabled ? (
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-md" onClick={() => open("change")}>{mode === "change" ? "Cancel" : "Change code"}</button>
            <button className="btn btn-md" onClick={lockNow}><Icon name="lock" size={14} />Lock now</button>
            <button className="btn btn-md btn-danger" onClick={() => open("off")}>{mode === "off" ? "Cancel" : "Turn off"}</button>
          </div>
        ) : (
          <button className="btn btn-md" onClick={() => open("on")}>{mode === "on" ? "Cancel" : "Turn on"}</button>
        )}
      </div>

      {enabled && (
        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-1.5">
          <div className="min-w-[180px] flex-1"><div className="font-medium">Auto-lock</div><div className="text-[13px] text-muted">Lock again after the app has been in the background.</div></div>
          <Segmented>
            {AUTOLOCK_OPTIONS.map((o) => (
              <SegBtn key={o.value} small on={autoLockMs === o.value} onClick={() => { setAutoLock(o.value); toast("Auto-lock updated"); }}>{AUTO_SHORT[o.value] ?? o.label}</SegBtn>
            ))}
          </Segmented>
        </div>
      )}

      {mode && (
        <form onSubmit={advance} className="anim-rise flex flex-col gap-3 rounded-[14px] border border-line bg-surface-2 p-4">
          <div className="flex items-baseline justify-between">
            <strong className="text-[13.5px] font-semibold">{label}</strong>
            {steps.length > 1 && <span className="text-[12px] text-faint">Step {slot + 1} of {steps.length}</span>}
          </div>
          <PasscodeDots filled={value.length} slots={4} invalid={bad} />
          <p role="status" aria-live="polite" className={`min-h-[18px] text-center text-[12.5px] ${bad ? "text-danger-text" : ready ? "text-ok" : "text-faint"}`}>{hint}</p>
          <PasscodePad value={value} disabled={busy} label={label} max={MAX_CODE_LEN}
            onChange={(next) => { setValue(next); if (note) setNote(""); }} />
          <button className={`btn h-10 ${blockedNow ? "btn-disabled" : mode === "off" ? "btn-danger-solid" : "btn-primary"}`} disabled={blockedNow}>
            {atLast ? (mode === "on" ? "Turn on app lock" : mode === "change" ? "Change code" : "Turn off app lock") : "Continue"}
          </button>
          {atLast && slot > 0 && (
            <button type="button" className="link-btn self-center text-[13px]" onClick={() => { setSlot(0); setCode(""); setConfirm(""); setNote(""); }}>Start over</button>
          )}
        </form>
      )}

      <p className="text-[12.5px] text-faint [text-wrap:pretty]">
        The app lock is a <strong className="text-muted">privacy screen</strong>, not encryption — it stops someone who picks up your
        unlocked phone. Use the <strong className="text-muted">Vault</strong> for data that must stay secret.
      </p>
    </section>
  );
}

function DeleteAccount({ hasPassword, email }: { hasPassword: boolean; email: string | null }) {
  const { deleteAccount } = useAuth();
  const [open, setOpen] = useState(false);
  const [pw, setPw] = useState("");
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const ready = typed.trim().toLowerCase() === (email ?? "").toLowerCase() && (!hasPassword || !!pw);

  const go = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    setBusy(true); setErr("");
    try { await deleteAccount(hasPassword ? pw : null); } // the auth listener then returns to the login screen
    catch (error) { setErr(authMessage(error)); setBusy(false); }
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-[200px] flex-1">
          <div className="font-semibold">Delete account</div>
          <div className="text-[13px] text-muted">Permanently removes your snippets, collections, images and sign-in.</div>
        </div>
        <button className="btn btn-md !border-danger !text-danger-text" onClick={() => setOpen((o) => !o)}>{open ? "Cancel" : "Delete…"}</button>
      </div>
      {open && (
        <form onSubmit={go} className="anim-rise grid max-w-[420px] gap-2">
          <span className="text-[13px] text-muted">Type <strong className="text-ink">{email}</strong> to confirm.</span>
          <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={email ?? ""} autoComplete="off"
            className="field !h-10 focus:!border-danger focus:!shadow-[0_0_0_3px_var(--danger-soft)]" />
          {hasPassword && (
            <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Your password" autoComplete="current-password"
              className="field !h-10 focus:!border-danger focus:!shadow-[0_0_0_3px_var(--danger-soft)]" />
          )}
          {!hasPassword && <p className="text-[13px] text-muted">You'll be asked to confirm with Google in a popup.</p>}
          {err && <FieldError>{err}</FieldError>}
          <button className={`btn h-[38px] ${ready ? "btn-danger-solid" : "btn-disabled"}`} disabled={!ready || busy}>{busy ? "Deleting…" : "Permanently delete my account"}</button>
        </form>
      )}
    </>
  );
}

export function FieldError({ children }: { children: React.ReactNode }) {
  return <span role="alert" className="flex items-center gap-1.5 text-[12.5px] text-danger-text"><Icon name="alert" size={13} />{children}</span>;
}

function Row({ label, hint, border, children }: { label: string; hint?: string; border?: boolean; children?: React.ReactNode }) {
  return (
    <div className={`flex flex-wrap items-center gap-3 py-3 ${border ? "border-b border-line" : ""}`}>
      <div className="min-w-[180px] flex-1">
        <div className="font-medium">{label}</div>
        {hint && <div className="text-[13px] text-muted">{hint}</div>}
      </div>
      {children}
    </div>
  );
}

export function Segmented({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap gap-0.5 rounded-[11px] border border-line bg-surface-2 p-[3px]">{children}</div>;
}
export function SegBtn({ on, onClick, mono, small, children }: { on: boolean; onClick(): void; mono?: boolean; small?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      className={`flex items-center gap-1.5 rounded-lg transition-all duration-200 ${small ? "h-7 px-2.5 text-[12.5px]" : "h-[30px] px-3 text-[13px]"} ${mono ? "min-w-11 justify-center font-mono text-[12.5px]" : "font-medium"} ${on ? "bg-surface text-ink shadow-[0_1px_3px_oklch(0_0_0/.2)]" : "text-muted hover:text-ink"}`}>
      {children}
    </button>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange(v: boolean): void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={`flex h-6 w-[42px] shrink-0 rounded-full p-0.5 transition-colors duration-200 ${on ? "bg-accent" : "bg-line-strong"}`}>
      <span className={`size-5 rounded-full bg-white shadow-[0_1px_3px_oklch(0_0_0/.3)] transition-transform duration-[250ms] [transition-timing-function:cubic-bezier(.3,1.4,.5,1)] ${on ? "translate-x-[18px]" : ""}`} />
    </button>
  );
}
