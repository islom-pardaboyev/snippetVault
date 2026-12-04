/** The Kept mark: a pair of braces on the orange tile. */
export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <span aria-hidden="true" style={{ width: size, height: size, fontSize: size * 0.43, borderRadius: size * 0.3 }}
      className="grid shrink-0 place-items-center bg-accent font-mono font-bold tracking-[-0.04em] text-accent-ink">
      {"{ }"}
    </span>
  );
}

export function Logo({ size = 30, text = "text-[18px]" }: { size?: number; text?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 font-bold tracking-[-0.02em] ${text}`}>
      <LogoMark size={size} /> Kept
    </span>
  );
}
