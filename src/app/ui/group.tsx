"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { type GroupState, joinAction, pickAction, startGroupAction } from "@/app/group/actions";
import { btn, cx, field, fieldLabel, Icon, Notice } from "@/app/ui/kit";
import { ALLERGENS } from "@/lib/commerce/allergens";

/** Re-reads the page every few seconds so everyone sees each other's picks. */
export function Refresher({ seconds = 5 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => router.refresh(), seconds * 1000);
    return () => clearInterval(timer);
  }, [router, seconds]);
  return null;
}

export function ShareLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-2">
      <input readOnly value={url} aria-label="Link to share" onFocus={(e) => e.target.select()} className={cx(field, "font-mono !text-[13px]")} />
      <button
        type="button"
        className={btn.primary}
        onClick={async () => {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
      >
        {copied ? "Copied" : "Copy link"}
      </button>
    </div>
  );
}

export function StartGroupForm({ restaurants }: { restaurants: { id: string; name: string; cuisine: string }[] }) {
  const [state, action, pending] = useActionState(startGroupAction, undefined);
  return (
    <form action={action} className="space-y-4">
      {state?.error && <Notice tone="error">{state.error}</Notice>}
      <div>
        <label htmlFor="restaurant_id" className={fieldLabel}>
          Restaurant
        </label>
        <select id="restaurant_id" name="restaurant_id" required className={field}>
          {restaurants.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} · {r.cuisine}
            </option>
          ))}
        </select>
      </div>
      <button className={btn.primary} disabled={pending}>
        <Icon name="plus" className="size-4" /> Start group order
      </button>
    </form>
  );
}

const DIETS = [
  ["veg", "Vegetarian"],
  ["jain", "Jain"],
  ["eggetarian", "Eggetarian"],
  ["nonveg", "Non-vegetarian"],
] as const;
const chip =
  "inline-flex cursor-pointer items-center gap-2 rounded-full border border-rule bg-paper px-3.5 py-2 text-sm font-bold transition-colors duration-200";

export function JoinForm({ code }: { code: string }) {
  const [state, action, pending] = useActionState(joinAction.bind(null, code), undefined);
  return (
    <form action={action} className="space-y-5">
      {state?.error && <Notice tone="error">{state.error}</Notice>}
      <div>
        <label htmlFor="name" className={fieldLabel}>
          Your name
        </label>
        <input id="name" name="name" required maxLength={40} autoComplete="given-name" className={field} placeholder="So the host knows whose dish is whose" />
      </div>
      <fieldset>
        <legend className={fieldLabel}>What you eat</legend>
        <div className="flex flex-wrap gap-2">
          {DIETS.map(([value, label], i) => (
            <label key={value} className={cx(chip, "has-[:checked]:border-brand has-[:checked]:bg-brand-tint")}>
              <input type="radio" name="diet" value={value} defaultChecked={i === 0} required className="size-4 accent-brand" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className={fieldLabel}>Allergies, if any</legend>
        <div className="flex flex-wrap gap-2">
          {ALLERGENS.map((a) => (
            <label key={a} className={cx(chip, "capitalize has-[:checked]:border-danger has-[:checked]:bg-danger-tint has-[:checked]:text-danger")}>
              <input type="checkbox" name="allergens" value={a} className="size-4 accent-danger" />
              {a.replace("_", " ")}
            </label>
          ))}
        </div>
      </fieldset>
      <button className={btn.primary} disabled={pending}>
        Join the order
      </button>
    </form>
  );
}

/** Minus, count, plus for one dish. A refused pick shows the reason under the buttons. */
export function PickButtons({ code, dishId, name, quantity, blocked }: { code: string; dishId: string; name: string; quantity: number; blocked: string }) {
  const [state, action, pending] = useActionState<GroupState, FormData>(pickAction.bind(null, code), undefined);
  const round = "grid size-9 place-items-center rounded-full font-bold transition-transform duration-200 enabled:hover:scale-110 disabled:opacity-40";
  return (
    <form action={action} className="flex shrink-0 flex-col items-end gap-1">
      <input type="hidden" name="dish_id" value={dishId} />
      <div className="flex items-center gap-2">
        {quantity > 0 && (
          <>
            <button name="change" value="-1" disabled={pending} aria-label={`One less ${name}`} className={cx(round, "border border-rule bg-paper text-ink")}>
              −
            </button>
            <span className="w-5 text-center text-sm font-extrabold tabular-nums">{quantity}</span>
          </>
        )}
        <button name="change" value="1" disabled={pending || !!blocked} aria-label={`Add ${name}`} title={blocked || undefined} className={cx(round, "bg-brand text-white shadow-glow")}>
          <Icon name="plus" className="size-4" />
        </button>
      </div>
      {state?.error && <span className="max-w-48 text-right text-[12px] font-semibold text-danger">{state.error}</span>}
    </form>
  );
}
