// Design-system primitives. No hooks here, so both server and client components can use them.
import Image from "next/image";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

/* ---------- Buttons ---------- */

const btnBase =
  "inline-flex items-center justify-center gap-2 rounded-ctl px-5 py-3 text-sm font-bold leading-none transition-[transform,box-shadow,background-color,border-color] duration-200 active:translate-y-0 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0";

export const btn = {
  primary: cx(btnBase, "bg-brand text-white shadow-glow hover:-translate-y-0.5 hover:bg-brand-deep"),
  /** Primary action on a red surface. */
  key: cx(btnBase, "bg-paper text-brand-deep shadow-lift hover:-translate-y-0.5"),
  plain: cx(btnBase, "border border-rule bg-paper text-ink hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-soft"),
  onBrand: cx(btnBase, "border border-white/50 bg-white/10 text-white backdrop-blur hover:bg-white/20"),
  danger: "text-sm font-bold text-danger underline-offset-4 hover:underline",
  link: "font-bold text-brand-deep underline-offset-4 hover:underline",
};

/* ---------- Form controls ---------- */

export const field =
  "w-full rounded-ctl border border-rule bg-ground/70 px-4 py-3 text-[15px] text-ink transition-[border-color,box-shadow,background-color] duration-200 placeholder:text-ink-3 hover:border-brand/30 focus:border-brand focus:bg-paper focus:outline-none focus:ring-4 focus:ring-brand-tint";
export const fieldLabel = "mb-1.5 block text-[13px] font-bold text-ink";
export const hint = "mt-1.5 text-[13px] leading-5 text-ink-3";

/* ---------- Icons (24px stroke set) ---------- */

const ICONS = {
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  store: "M4 9h16l-1-5H5L4 9Zm1 0v11h14V9M9 20v-6h6v6",
  chat: "M4 5h16v11H9l-5 4V5Z",
  bag: "M5 8h14l-1 13H6L5 8Zm4 0V6a3 3 0 0 1 6 0v2",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 9a8 8 0 0 1 16 0",
  key: "M15 7a4 4 0 1 1 0 8 4 4 0 0 1 0-8Zm-2.8 6.8-8 8m3-3 2 2",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 5 5",
  logout: "M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 8l-4 4 4 4m-4-4h10",
  mail: "M3 6h18v12H3V6Zm0 1 9 6 9-6",
  lock: "M6 11h12v9H6v-9Zm2 0V8a4 4 0 0 1 8 0v3",
  eye: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  eyeOff: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM4 4l16 16",
  plus: "M12 5v14M5 12h14",
  pin: "M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Zm0-8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-14v5l3 2",
  arrow: "M5 12h14m-5-5 5 5-5 5",
  check: "m5 12.5 4.5 4.5L19 7.5",
  spark: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z",
  cart: "M3 4h2.2l2.3 11h10.3L20 7H6.3M9.5 20.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm7.5 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z",
  trash: "M5 7h14M10 7V4h4v3m-7 0 1 13h8l1-13",
  mic: "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5 11a7 7 0 0 0 14 0M12 18v3",
} as const;
export type IconName = keyof typeof ICONS;

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cx("size-5 shrink-0", className)}
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

/* ---------- Card ---------- */

export function Panel({
  title,
  aside,
  children,
  className,
  flush,
  id,
}: {
  title?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
  flush?: boolean;
  id?: string;
}) {
  return (
    <section id={id} className={cx("scroll-mt-6 overflow-hidden rounded-box border border-rule bg-paper shadow-soft", className)}>
      {title && (
        <header className="flex items-center justify-between gap-3 px-5 pt-5 sm:px-6">
          <h2 className="text-lg font-extrabold tracking-[-0.02em]">{title}</h2>
          {aside && <div className="text-[13px] font-semibold text-ink-3">{aside}</div>}
        </header>
      )}
      <div className={flush ? "" : "p-5 sm:p-6"}>{children}</div>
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
    <svg viewBox="0 0 16 16" role="img" aria-label={m.label} className={cx("inline-block size-4 shrink-0", m.color, className)}>
      <rect x="1" y="1" width="14" height="14" rx="3.5" fill="#fff" stroke="currentColor" strokeWidth="1.6" />
      {m.shape}
    </svg>
  );
}

/* ---------- Food art: the dataset has no photos, so an emoji plate stands in ---------- */

const FOOD: [RegExp, string][] = [
  [/biryani|pulao/i, "🍛"],
  [/noodle|hakka|chow|soup/i, "🍜"],
  [/fried rice|rice/i, "🍚"],
  [/manchurian|chilli|schezwan|kung pao/i, "🥡"],
  [/momo|dumpling/i, "🥟"],
  [/roll|kathi|wrap|frankie/i, "🌯"],
  [/prawn|shrimp/i, "🍤"],
  [/crab/i, "🦀"],
  [/fish/i, "🐟"],
  [/chicken|tikka|kebab|tandoori/i, "🍗"],
  [/egg|omelette/i, "🍳"],
  [/salad|bowl|sprout/i, "🥗"],
  [/smoothie|juice|lassi|shake/i, "🥤"],
  [/brownie|cake|pastry/i, "🍰"],
  [/ice cream|kulfi/i, "🍨"],
  [/jamun|rasmalai|custard|kheer|halwa|payasam/i, "🍮"],
  [/chikki/i, "🥜"],
  [/pav|dabeli|burger/i, "🍔"],
  [/puri|chaat|bhel|sev/i, "🥙"],
  [/dosa|uttapam|paratha|naan|kulcha|roti/i, "🫓"],
  [/idli|vada/i, "🥣"],
  [/paneer|masala|makhani|dal|curry|rogan|chole|korma|sambar/i, "🍲"],
];
const CUISINE: Record<string, string> = {
  "South Indian": "🫓",
  Chinese: "🥡",
  "Street Food": "🥙",
  Healthy: "🥗",
  "North Indian": "🍲",
  Seafood: "🍤",
  Biryani: "🍛",
  Desserts: "🍰",
};
export const foodEmoji = (name: string) => FOOD.find(([re]) => re.test(name))?.[1] ?? "🍽️";
export const cuisineEmoji = (cuisine: string) => CUISINE[cuisine] ?? "🍽️";

/** Round "plate" holding a food emoji. Decorative: the name is always next to it. */
/* ---------- Food photos ---------- */

// One photo per base dish name in public/food (see CREDITS.md there). "Masala Dosa (Large)" uses masala-dosa.jpg.
export const foodImage = (dish: string) => `/food/${dish.replace(/\s*\(.*\)$/, "").trim().toLowerCase().replace(/\s+/g, "-")}.jpg`;

const CUISINE_DISH: Record<string, string> = {
  "South Indian": "Masala Dosa",
  Chinese: "Veg Hakka Noodles",
  "Street Food": "Pani Puri",
  Healthy: "Quinoa Salad",
  "North Indian": "Paneer Butter Masala",
  Seafood: "Prawn Curry",
  Biryani: "Hyderabadi Chicken Biryani",
  Desserts: "Gulab Jamun",
};
export const cuisineImage = (cuisine: string) => foodImage(CUISINE_DISH[cuisine] ?? "Veg Thali");

/** A cropped food photo that fills its box. Give the box a size or an aspect ratio through className. */
export function Photo({ dish, src, sizes = "320px", className, zoom = true }: { dish?: string; src?: string; sizes?: string; className?: string; zoom?: boolean }) {
  return (
    <span className={cx("relative block shrink-0 overflow-hidden bg-brand-tint", className)}>
      <Image
        src={src ?? foodImage(dish ?? "Veg Thali")}
        alt=""
        fill
        sizes={sizes}
        className={cx("object-cover", zoom && "transition-transform duration-500 group-hover:scale-110")}
      />
    </span>
  );
}

/** Rating as a filled green pill, the way food apps show it. */
export function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1 rounded-lg bg-veg px-1.5 py-0.5 text-[12px] font-extrabold tabular-nums text-white", className)}>
      <span className="sr-only">Rated</span>
      {value.toFixed(1)}
      <svg viewBox="0 0 12 12" aria-hidden className="size-2.5">
        <path fill="currentColor" d="m6 .8 1.6 3.3 3.6.5-2.6 2.5.6 3.6L6 9 2.8 10.7l.6-3.6L.8 4.6l3.6-.5z" />
      </svg>
    </span>
  );
}

export function Plate({ emoji, className }: { emoji: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cx(
        "grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-tint to-sun-tint shadow-[inset_0_-6px_12px_rgb(224_36_43/0.08)]",
        className ?? "size-12 text-2xl",
      )}
    >
      {emoji}
    </span>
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
    plain: "bg-ground text-ink-2",
    sun: "bg-sun-tint text-[#7a4b00]",
    brand: "bg-brand-tint text-brand-deep",
    ok: "bg-ok-tint text-ok",
    danger: "bg-danger-tint text-danger",
    ink: "bg-ink text-white",
  };
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-bold leading-4",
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
    <Tag tone="sun" className="tabular-nums">
      <svg viewBox="0 0 12 12" aria-hidden className="size-3 text-sun">
        <path fill="currentColor" d="m6 .8 1.6 3.3 3.6.5-2.6 2.5.6 3.6L6 9 2.8 10.7l.6-3.6L.8 4.6l3.6-.5z" />
      </svg>
      <span className="sr-only">Rated</span>
      {value.toFixed(1)}
    </Tag>
  );
}

/** Mark: a forked twig in a rounded red tile. */
export function Logo({ onBrand }: { onBrand?: boolean }) {
  return (
    <Link href="/" className="group inline-flex items-center gap-2.5" aria-label="Twiggy Genie, home">
      <svg viewBox="0 0 32 32" aria-hidden className="size-9 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-105">
        <rect width="32" height="32" rx="10" className={onBrand ? "fill-white" : "fill-brand"} />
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
        "animate-rise flex items-start gap-2 rounded-ctl px-4 py-3 text-sm font-semibold",
        tone === "error" ? "bg-danger-tint text-danger" : "bg-ok-tint text-ok",
      )}
    >
      <Icon name={tone === "error" ? "lock" : "check"} className="mt-0.5 size-4" />
      <span>{children}</span>
    </p>
  );
}

export function ButtonLink({ variant = "primary", ...props }: ComponentProps<typeof Link> & { variant?: keyof typeof btn }) {
  return <Link {...props} className={cx(btn[variant], props.className)} />;
}

export { cx };
