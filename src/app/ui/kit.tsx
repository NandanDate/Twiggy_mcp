// Design-system primitives. No hooks here, so both server and client components can use them.
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

/* ---------- Buttons ---------- */

const btnBase =
  "inline-flex items-center justify-center gap-2 rounded-ctl border-[1.5px] border-ink px-4 py-2.5 text-sm font-semibold leading-none transition-[transform,box-shadow,background-color] duration-100 disabled:cursor-not-allowed disabled:opacity-55";
const btnKey =
  "shadow-key hover:-translate-x-px hover:-translate-y-px hover:shadow-[4px_4px_0_0_var(--color-ink)] active:translate-x-[3px] active:translate-y-[3px] active:shadow-none disabled:translate-x-0 disabled:translate-y-0 disabled:shadow-key";

export const btn = {
  primary: cx(btnBase, btnKey, "bg-brand text-white hover:bg-brand-deep"),
  /** Primary action on a cobalt field: white key on the ink offset. */
  key: cx(btnBase, btnKey, "bg-paper text-ink hover:bg-brand-tint"),
  plain: cx(btnBase, "bg-paper text-ink hover:bg-ground"),
  onBrand: cx(btnBase, "border-white bg-transparent text-white hover:bg-white/15"),
  danger: "text-sm font-semibold text-danger underline decoration-[1.5px] underline-offset-4 hover:no-underline",
  link: "font-semibold text-brand underline decoration-[1.5px] underline-offset-4 hover:no-underline",
};

/* ---------- Form controls ---------- */

export const field =
  "w-full rounded-ctl border-[1.5px] border-ink bg-paper px-3 py-2.5 text-[15px] text-ink placeholder:text-ink-3 focus:border-brand focus:outline-none focus:ring-[3px] focus:ring-brand-tint";
export const fieldLabel = "mb-1.5 block text-[13px] font-semibold text-ink";
export const hint = "mt-1.5 text-[13px] leading-5 text-ink-3";

/* ---------- Panel: bordered box with an optional ruled header strip ---------- */

export function Panel({
  title,
  aside,
  children,
  className,
  flush,
}: {
  title?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
  flush?: boolean;
}) {
  return (
    <section className={cx("overflow-hidden rounded-box border-[1.5px] border-ink bg-paper", className)}>
      {title && (
        <header className="flex items-center justify-between gap-3 border-b-[1.5px] border-ink bg-ground px-4 py-2.5 sm:px-5">
          <h2 className="text-[15px] font-bold tracking-[-0.01em]">{title}</h2>
          {aside && <div className="text-[13px] text-ink-2">{aside}</div>}
        </header>
      )}
      <div className={flush ? "" : "p-4 sm:p-5"}>{children}</div>
    </section>
  );
}

/* ---------- Food marks: shape and colour both carry the meaning ---------- */

const MARKS = {
  veg: { label: "Vegetarian", color: "text-veg", shape: <circle cx="8" cy="8" r="3.6" fill="currentColor" /> },
  egg: { label: "Contains egg", color: "text-egg", shape: <ellipse cx="8" cy="8.3" rx="3" ry="3.9" fill="currentColor" /> },
  nonveg: { label: "Non-vegetarian", color: "text-nonveg", shape: <path d="M8 3.9 12.3 11.6H3.7Z" fill="currentColor" /> },
} as const;
export type MarkKind = keyof typeof MARKS;

export function FoodMark({ kind, className }: { kind: MarkKind; className?: string }) {
  const m = MARKS[kind];
  return (
    <svg
      viewBox="0 0 16 16"
      role="img"
      aria-label={m.label}
      className={cx("inline-block size-4 shrink-0", m.color, className)}
    >
      <rect x="1" y="1" width="14" height="14" rx="2.5" fill="#fff" stroke="currentColor" strokeWidth="1.6" />
      {m.shape}
    </svg>
  );
}

/* ---------- Small pieces ---------- */

export function Tag({
  children,
  tone = "plain",
  className,
}: {
  children: ReactNode;
  tone?: "plain" | "sun" | "brand" | "ok" | "danger" | "ink";
  className?: string;
}) {
  const tones = {
    plain: "border-rule bg-paper text-ink-2",
    sun: "border-ink bg-sun text-ink",
    brand: "border-brand bg-brand-tint text-brand-deep",
    ok: "border-ok bg-ok-tint text-ok",
    danger: "border-danger bg-danger-tint text-danger",
    ink: "border-ink bg-ink text-white",
  };
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-[5px] border-[1.5px] px-1.5 py-0.5 text-[12px] font-semibold leading-4",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Rating({ value }: { value: number }) {
  return (
    <Tag tone="ink" className="tabular-nums">
      <svg viewBox="0 0 12 12" aria-hidden className="size-3 text-sun">
        <path fill="currentColor" d="m6 .8 1.6 3.3 3.6.5-2.6 2.5.6 3.6L6 9 2.8 10.7l.6-3.6L.8 4.6l3.6-.5z" />
      </svg>
      <span className="sr-only">Rated</span>
      {value.toFixed(1)}
    </Tag>
  );
}

/** Mark: a forked twig inside a ruled square. Wordmark set in the display face. */
export function Logo({ onBrand }: { onBrand?: boolean }) {
  return (
    <Link href="/" className="group inline-flex items-center gap-2.5" aria-label="Twiggy Genie, home">
      <svg viewBox="0 0 32 32" aria-hidden className="size-8">
        <rect x="1" y="1" width="30" height="30" rx="7" className={onBrand ? "fill-white" : "fill-brand"} />
        <path
          d="M16 26V14m0 0L9.5 7.5M16 14l6.5-6.5M16 19l4.5-4.5"
          fill="none"
          strokeWidth="2.6"
          strokeLinecap="round"
          className={onBrand ? "stroke-brand" : "stroke-white"}
        />
        <circle cx="22.5" cy="7.5" r="2.4" className="fill-sun" />
      </svg>
      <span className={cx("font-display text-[21px] font-extrabold tracking-[-0.03em]", onBrand ? "text-white" : "text-ink")}>
        twiggy<span className={onBrand ? "text-sun" : "text-brand"}> genie</span>
      </span>
    </Link>
  );
}

export function Notice({ tone, children }: { tone: "error" | "ok"; children: ReactNode }) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={cx(
        "flex items-start gap-2 rounded-ctl border-[1.5px] px-3 py-2.5 text-sm font-medium",
        tone === "error" ? "border-danger bg-danger-tint text-danger" : "border-ok bg-ok-tint text-ok",
      )}
    >
      <svg viewBox="0 0 16 16" aria-hidden className="mt-0.5 size-4 shrink-0">
        {tone === "error" ? (
          <path fill="currentColor" d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Zm-.8 3.3h1.6v4.4H7.2V4.8Zm.8 7a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z" />
        ) : (
          <path fill="currentColor" d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Zm-1 9.2L4.3 8l1.1-1.1L7 8.5l3.6-3.6L11.700 6 7 10.7Z" />
        )}
      </svg>
      <span>{children}</span>
    </p>
  );
}

export function ButtonLink({ variant = "primary", ...props }: ComponentProps<typeof Link> & { variant?: keyof typeof btn }) {
  return <Link {...props} className={cx(btn[variant], props.className)} />;
}

export { cx };
