type BadgeVariant = "ok" | "error" | "aborted" | "warn" | "neutral";

const VARIANT_STYLES: Record<BadgeVariant, string> = {
  ok: "bg-emerald-900 text-emerald-300",
  error: "bg-red-900 text-red-300",
  aborted: "bg-yellow-900 text-yellow-300",
  warn: "bg-orange-900 text-orange-300",
  neutral: "bg-zinc-800 text-zinc-400",
};

export function Badge({ variant, children }: { variant: BadgeVariant; children: React.ReactNode }) {
  return (
    <span
      className={`inline-block rounded px-1.5 py-0.5 text-xs font-mono font-semibold ${VARIANT_STYLES[variant]}`}
    >
      {children}
    </span>
  );
}

export function statusVariant(status: string | null | undefined): BadgeVariant {
  if (status === "ok") return "ok";
  if (status === "error") return "error";
  if (status === "aborted") return "aborted";
  return "neutral";
}
