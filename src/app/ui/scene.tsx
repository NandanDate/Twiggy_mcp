// Illustrations built from the product itself: a real example order and floating food plates.
import { cx, FoodMark, Icon, Plate, Photo } from "@/app/ui/kit";

/**
 * One Genie order, played as a short sequence. Uses real catalogue rows
 * (dish D1216 at restaurant R049) and real match counts for the veg demo profile.
 */
export function OrderDemo({ className }: { className?: string }) {
  const step = (i: number) => ({ animationDelay: `${200 + i * 260}ms` });
  return (
    <div className={cx("rounded-box bg-paper p-4 text-ink shadow-lift", className)}>
      <div className="flex items-center gap-2.5">
        <span className="grid size-9 place-items-center rounded-full bg-brand text-white">
          <Icon name="spark" className="size-[18px]" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-extrabold leading-4">Genie</p>
          <p className="flex items-center gap-1 text-[12px] text-ink-3">
            <FoodMark kind="veg" className="!size-3" /> Vegetarian · no peanut · Bengaluru
          </p>
        </div>
      </div>

      <p
        className="animate-rise ml-auto mt-4 w-fit max-w-[88%] rounded-[18px] rounded-br-md bg-brand px-3.5 py-2.5 text-sm font-semibold leading-5 text-white"
        style={step(0)}
      >
        Something spicy under ₹300, no peanuts. I&apos;m vegetarian.
      </p>

      <ol className="mt-3 space-y-1.5 text-[13px]">
        {[
          ["search_restaurants", "22 dishes, 10 restaurants"],
          ["add_to_cart", "Diet, allergens passed"],
          ["preview_order", "Valid 5 minutes"],
        ].map(([tool, result], i) => (
          <li key={tool} className="animate-rise flex items-center gap-2 rounded-xl bg-ground px-3 py-2" style={step(i + 1)}>
            <span className="grid size-5 shrink-0 place-items-center rounded-full bg-ok-tint text-ok">
              <Icon name="check" className="size-3.5" />
            </span>
            <code className="font-mono text-[12px] font-semibold text-ink">{tool}</code>
            <span className="ml-auto text-right text-ink-2">{result}</span>
          </li>
        ))}
      </ol>

      <div className="animate-rise mt-3 flex items-center gap-3 rounded-2xl border border-rule p-3" style={step(4)}>
        <Plate emoji="🍲" />
        <div className="min-w-0 grow">
          <p className="flex items-center gap-1.5 text-sm font-extrabold">
            <FoodMark kind="veg" className="!size-3.5" />
            <span className="truncate">Kadai Paneer (Combo)</span>
          </p>
          <p className="truncate text-[12px] text-ink-3">Chaat House 49 · spice 4 of 5 · contains dairy</p>
        </div>
        <p className="font-display text-lg font-extrabold tabular-nums">₹184</p>
      </div>

      <div
        className="animate-rise mt-3 flex items-center justify-between gap-3 rounded-2xl bg-sun px-4 py-3 text-sm font-extrabold"
        style={step(5)}
      >
        <span>Order this for ₹184?</span>
        <span className="flex items-center gap-2 whitespace-nowrap">
          <span className="animate-ping-soft size-2 rounded-full bg-ink" />
          Waiting for your yes
        </span>
      </div>
      <p className="mt-3 text-[12px] leading-4 text-ink-3">
        Example from the sample catalogue, with real match counts.
      </p>
    </div>
  );
}

const BADGES = [
  { emoji: "🍛", pos: "left-[4%] top-[16%]", delay: "0s", tilt: "-6deg" },
  { emoji: "🥗", pos: "left-[0%] top-[46%]", delay: "-2s", tilt: "5deg" },
  { emoji: "🍜", pos: "left-[6%] top-[74%]", delay: "-4s", tilt: "-4deg" },
];

/** Sign-in illustration: food plates feeding into a Genie order, on concentric rings. */
export function GenieScene() {
  return (
    <div className="relative mx-auto aspect-[10/9] w-full max-w-[560px]">
      <div className="absolute inset-[6%] rounded-full bg-white/10" />
      <div className="absolute inset-[18%] rounded-full bg-white/10" />
      <div className="animate-drift absolute right-[2%] top-[4%] size-24 rounded-full bg-sun/30 blur-2xl" />
      {/* connectors from the plates to the order card */}
      <svg viewBox="0 0 100 90" aria-hidden className="absolute inset-0 size-full text-white/35" fill="none" stroke="currentColor" strokeWidth="1.2" strokeDasharray="2 2.5">
        <path d="M15 22 C 30 22, 30 45, 44 45" />
        <path d="M11 49 H 44" />
        <path d="M17 73 C 30 73, 30 50, 44 50" />
      </svg>
      {BADGES.map((b) => (
        <span
          key={b.emoji}
          aria-hidden
          className={cx("animate-float absolute grid size-[15%] place-items-center rounded-full bg-white text-[clamp(1.4rem,2.6vw,2.2rem)] shadow-lift ring-8 ring-white/20", b.pos)}
          style={{ animationDelay: b.delay, ["--tilt" as string]: b.tilt }}
        >
          {b.emoji}
        </span>
      ))}
      <OrderDemo className="absolute right-0 top-1/2 w-[62%] min-w-[300px] -translate-y-1/2" />
    </div>
  );
}

/** Loose floating plates for the home banner. */
export function FloatingPlates() {
  const plates = [
    { dish: "Hyderabadi Chicken Biryani", cls: "right-[30%] top-[8%] size-28", delay: "0s", tilt: "-7deg" },
    { dish: "Masala Dosa", cls: "right-[4%] top-[4%] size-24", delay: "-1.5s", tilt: "6deg" },
    { dish: "Paneer Butter Masala", cls: "right-[12%] top-[38%] size-36", delay: "-3s", tilt: "4deg" },
    { dish: "Gulab Jamun", cls: "right-[38%] bottom-[6%] size-24", delay: "-4.5s", tilt: "-5deg" },
    { dish: "Pav Bhaji", cls: "right-[1%] bottom-[8%] size-28", delay: "-2.2s", tilt: "8deg" },
  ];
  return (
    <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 hidden w-[46%] md:block">
      <div className="animate-drift absolute right-[10%] top-[10%] size-64 rounded-full bg-white/15" />
      {plates.map((p) => (
        <span
          key={p.dish}
          className={cx("animate-float absolute rounded-full shadow-lift ring-4 ring-white", p.cls)}
          style={{ animationDelay: p.delay, ["--tilt" as string]: p.tilt }}
        >
          <Photo dish={p.dish} sizes="160px" zoom={false} className="size-full rounded-full" />
        </span>
      ))}
    </div>
  );
}
