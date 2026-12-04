import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth, authMessage } from "../hooks/auth";
import { useOnline, useToast } from "../hooks/ui";
import { LogoMark } from "../components/Logo";
import { Icon, type IconName } from "../components/Icon";
import { CodeLines } from "../components/CodeBlock";

const HERO_CODE = `export function useDebounce<T>(value: T, delay = 300) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);

  return debounced;
}`;

const PW_MIN = 8;
const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

/* 1–4 strength bars, as in the design: length, mixed case, digits, symbols. */
const strength = (pw: string) =>
  !pw ? 0 : [pw.length >= PW_MIN, /[a-z]/.test(pw) && /[A-Z]/.test(pw), /\d/.test(pw), /[^\w\s]/.test(pw)].filter(Boolean).length || 1;
const S_COLOR = ["var(--danger)", "var(--danger)", "var(--warn)", "var(--info)", "var(--ok)"];
const S_LABEL = ["", "Weak", "Fair", "Good", "Strong"];

export function Login() {
  const { signIn, signUp, signInWithGoogle, reset } = useAuth();
  const online = useOnline();
  const toast = useToast();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState<false | "email" | "google">(false);
  const [touched, setTouched] = useState({ email: false, pw: false });
  const [submitted, setSubmitted] = useState(false);
  const [serverErr, setServerErr] = useState("");
  const [shakeKey, setShakeKey] = useState(0);
  const up = mode === "up";

  const errs = {
    email: !emailOk(email) ? (email ? "That doesn't look like an email address." : "Enter your email.") : "",
    pw: !pw ? "Enter a password."
      : up && pw.length < PW_MIN ? `Add ${PW_MIN - pw.length} more character${PW_MIN - pw.length === 1 ? "" : "s"}.` : "",
  };
  const showErr = (k: "email" | "pw") => ((touched[k] || submitted) && errs[k]) || "";
  const banner = serverErr || (submitted && (errs.email || errs.pw) ? (up ? "We couldn't create your account." : "We couldn't sign you in.") : "");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setServerErr("");
    if (errs.email || errs.pw) { setSubmitted(true); setShakeKey((k) => k + 1); return; }
    setBusy("email");
    try {
      await (up ? signUp(email.trim(), pw, name.trim() || undefined) : signIn(email.trim(), pw));
    } catch (err) {
      setServerErr(authMessage(err)); setShakeKey((k) => k + 1); setBusy(false);
    }
  };
  const google = async () => {
    setServerErr(""); setBusy("google");
    try { await signInWithGoogle(); }
    catch (err) { setServerErr(authMessage(err)); setShakeKey((k) => k + 1); setBusy(false); }
  };
  const forgot = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (!emailOk(email)) { setTouched((t) => ({ ...t, email: true })); return toast("Enter your email first", { kind: "warning", desc: "We'll send the reset link there." }); }
    try { await reset(email.trim()); toast("Check your inbox", { kind: "info", desc: `We sent a reset link to ${email.trim()}.` }); }
    catch (err) { toast("Couldn't send the reset link", { kind: "error", desc: authMessage(err) }); }
  };
  const switchMode = () => { setMode(up ? "in" : "up"); setSubmitted(false); setServerErr(""); setTouched({ email: false, pw: false }); };

  const score = strength(pw);

  return (
    <div className="grid min-h-screen min-[1000px]:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex flex-col justify-center px-6 py-12">
        <form onSubmit={submit} noValidate className="anim-rise mx-auto flex w-full max-w-[380px] flex-col gap-[22px] [animation-duration:.5s]">
          <div className="flex items-center gap-2.5">
            <LogoMark size={32} />
            <span className="text-[19px] font-bold tracking-[-0.03em]">Kept</span>
          </div>
          <div>
            <h1 className="mb-1.5 text-[28px] font-[650] leading-[1.15] tracking-[-0.035em]">{up ? "Create your account" : "Welcome back"}</h1>
            <p className="text-muted">{up ? "Start saving snippets in under a minute." : "Sign in to open your snippet library."}</p>
          </div>

          {banner && (
            <div key={shakeKey} role="alert" className="anim-shake flex items-start gap-2.5 rounded-xl border border-danger bg-danger-soft px-3.5 py-3">
              <Icon name="alert" size={17} className="mt-px text-danger-text" />
              <div className="flex flex-col gap-0.5">
                <strong className="text-[13.5px] font-semibold">{serverErr ? (up ? "We couldn't create your account." : "We couldn't sign you in.") : banner}</strong>
                <span className="text-[13px] text-muted">{serverErr || "Fix the highlighted fields and try again."}</span>
              </div>
            </div>
          )}
          {!online && (
            <div role="status" className="flex items-center gap-2.5 rounded-xl border border-warn bg-warn-soft px-3.5 py-3 text-[13.5px]">
              <Icon name="wifioff" size={17} className="text-warn" />
              <span><strong className="font-semibold">You're offline.</strong> <span className="text-muted">Connect to the internet to sign in.</span></span>
            </div>
          )}

          <button type="button" className="btn h-[42px] gap-2.5 text-[14px] active:scale-[.98]" onClick={google} disabled={!!busy || !online}>
            {busy === "google" ? <Icon name="refresh" size={17} className="anim-spin" /> : <GoogleG />}
            Continue with Google
          </button>
          <div className="flex items-center gap-3 text-[12px] text-faint">
            <span className="h-px flex-1 bg-line" />or with email<span className="h-px flex-1 bg-line" />
          </div>

          <div className="flex flex-col gap-3.5">
            {up && (
              <Field label="Full name" icon="users" className="anim-rise [animation-duration:.3s]">
                <input className="field pl-[38px]" autoComplete="name" placeholder="Ada Lovelace" value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
            )}
            <Field label="Email" icon="mail" error={showErr("email")}>
              <input className={`field pl-[38px] ${showErr("email") ? "field-error" : ""}`} type="email" autoComplete="email" inputMode="email"
                placeholder="you@company.com" value={email} aria-invalid={!!showErr("email")}
                onChange={(e) => { setEmail(e.target.value); setServerErr(""); }}
                onBlur={() => email && setTouched((t) => ({ ...t, email: true }))} />
            </Field>
            <Field label="Password" icon="lock" error={showErr("pw")}
              extra={!up && <a href="#" onClick={forgot} className="text-[12.5px] font-medium text-accent hover:text-accent-hover">Forgot password?</a>}>
              <input className={`field pl-[38px] pr-[42px] ${showErr("pw") ? "field-error" : ""}`} type={show ? "text" : "password"}
                autoComplete={up ? "new-password" : "current-password"} placeholder={up ? `At least ${PW_MIN} characters` : "Your password"}
                value={pw} aria-invalid={!!showErr("pw")}
                onChange={(e) => { setPw(e.target.value); setServerErr(""); }}
                onBlur={() => pw && setTouched((t) => ({ ...t, pw: true }))} />
              <button type="button" aria-label={show ? "Hide password" : "Show password"} onClick={() => setShow((s) => !s)}
                className="absolute right-1.5 top-1.5 grid size-[30px] place-items-center rounded-[7px] text-faint transition hover:bg-surface-2 hover:text-ink">
                <Icon name={show ? "eyeoff" : "eye"} size={16} />
              </button>
            </Field>
            {up && pw.length > 0 && (
              <div className="anim-fade -mt-1.5 flex items-center gap-2.5">
                <div className="grid flex-1 grid-cols-4 gap-1">
                  {[1, 2, 3, 4].map((i) => (
                    <span key={i} className="h-1 rounded-sm transition-[background] duration-[250ms]" style={{ background: i <= score ? S_COLOR[score] : "var(--surface-3)" }} />
                  ))}
                </div>
                <span className="min-w-11 text-right text-[12px] font-semibold" style={{ color: S_COLOR[score] }}>{S_LABEL[score]}</span>
              </div>
            )}
            <button className="btn btn-primary btn-lg mt-1 active:scale-[.98]" disabled={!!busy || !online}>
              {busy === "email" && <Icon name="refresh" size={17} className="anim-spin" />}
              {busy === "email" ? (up ? "Creating account…" : "Signing in…") : up ? "Create account" : "Sign in"}
            </button>
          </div>

          <p className="text-center text-[13.5px] text-muted">
            {up ? "Already have an account?" : "New to Kept?"}{" "}
            <button type="button" className="link-btn" onClick={switchMode}>{up ? "Sign in" : "Create an account"}</button>
          </p>
          <p className="text-center text-[12px] leading-relaxed text-faint">
            By continuing you agree to the{" "}
            <Link to="/terms" className="underline underline-offset-4 hover:text-muted">Terms</Link> and{" "}
            <Link to="/privacy" className="underline underline-offset-4 hover:text-muted">Privacy Policy</Link>.
          </p>
        </form>
      </div>

      <div className="relative hidden flex-col justify-center overflow-hidden border-l border-line bg-surface bg-[radial-gradient(var(--line)_1px,transparent_1px)] [background-size:22px_22px] p-16 min-[1000px]:flex">
        <div className="anim-rise flex max-w-[520px] flex-col gap-8 [animation-delay:.1s] [animation-duration:.6s]">
          <h2 className="text-[44px] font-bold leading-[1.05] tracking-[-0.045em]">
            The code you keep rewriting,<br /><span className="text-accent">found in a keystroke.</span>
          </h2>
          <div className="-rotate-[1.2deg] overflow-hidden rounded-2xl border border-line-strong bg-code shadow-float">
            <div className="flex items-center gap-2 border-b border-line px-3.5 py-2.5 text-[12.5px] text-muted">
              <span className="size-2 rounded-full bg-[oklch(0.68_0.13_245)]" />useDebounce.ts
              <span className="ml-auto flex items-center gap-1.5 text-ok"><Icon name="check" size={14} />Copied</span>
            </div>
            <CodeLines code={HERO_CODE} lang="TypeScript" numbers wrap={false} size={12.5} />
          </div>
          <div className="grid gap-3.5">
            <Feature icon="search"><strong>Search everything</strong> by title, tag, language or code</Feature>
            <Feature icon="copy"><strong>One click to copy</strong>, straight into your editor</Feature>
            <Feature icon="folder"><strong>Collections</strong> to keep projects tidy</Feature>
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({ label, icon, error, extra, className = "", children }: {
  label: string; icon: IconName; error?: string; extra?: React.ReactNode; className?: string; children: React.ReactNode;
}) {
  return (
    <label className={`flex flex-col gap-1.5 ${className}`}>
      <span className="flex justify-between text-[13px] font-medium">{label}{extra}</span>
      <span className="relative block">
        <Icon name={icon} size={16} className="pointer-events-none absolute left-3 top-[13px] text-faint" />
        {children}
      </span>
      {error && <span className="anim-fade flex items-center gap-1.5 text-[12.5px] text-danger-text"><Icon name="alert" size={13} />{error}</span>}
    </label>
  );
}

function Feature({ icon, children }: { icon: IconName; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 text-muted [&_strong]:font-semibold [&_strong]:text-ink">
      <span className="grid size-8 place-items-center rounded-[9px] bg-accent-soft text-accent"><Icon name={icon} size={16} /></span>
      <span>{children}</span>
    </div>
  );
}

function GoogleG() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z" />
      <path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
    </svg>
  );
}
