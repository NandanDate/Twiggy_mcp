"use client";

import { useActionState } from "react";
import { checkout } from "@/app/actions";
import { btn, cx } from "@/app/ui/kit";

const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;

const ACK_TEXT: Record<string, (total: number, budget: number | null) => string> = {
  HIGH_VALUE: (total) => `Yes, I want to place an order of ${rupees(total)}, which is above ₹2,000.`,
  OVER_BUDGET: (total, budget) => `Yes, go over my budget of ${rupees(budget ?? 0)} for this order.`,
};

/** Two steps, the same as the agent's: review (creates a confirmation), then place with that confirmation. */
export function Checkout({ total, budget, disabled }: { total: number; budget: number | null; disabled?: string }) {
  const [state, action, pending] = useActionState(checkout, undefined);
  const preview = state?.preview;
  return (
    <form action={action} className="mt-4">
      {state?.error && (
        <p role="alert" className="animate-rise mb-3 rounded-xl bg-danger-tint px-3 py-2.5 text-[13px] font-semibold leading-5 text-danger">
          {state.error}
        </p>
      )}
      {preview ? (
        <div className="animate-rise rounded-2xl bg-sun-tint p-4">
          <input type="hidden" name="confirmation_id" value={preview.confirmation_id} />
          <p className="font-display text-base font-extrabold">Place this order for {rupees(preview.total)}?</p>
          <p className="mt-1 text-[13px] leading-5 text-ink-2">
            Delivered to {preview.address}
            {preview.eta_minutes != null && `, in about ${preview.eta_minutes > 120 ? `${Math.round(preview.eta_minutes / 60)} hours` : `${preview.eta_minutes} min`}`}. Pay on delivery.
          </p>
          {preview.requires_ack.map((a) => (
            <label key={a} className="mt-3 flex items-start gap-2.5 text-[13px] font-semibold leading-5">
              <input type="checkbox" name="ack" value={a} required className="mt-0.5 size-4 accent-[var(--color-brand)]" />
              {ACK_TEXT[a]?.(preview.total, budget) ?? a}
            </label>
          ))}
          <button disabled={pending} className={cx(btn.primary, "mt-4 w-full", pending && "animate-pulse")}>
            {pending ? "Placing…" : `Yes, place order · ${rupees(preview.total)}`}
          </button>
          <p className="mt-2 text-center text-[12px] text-ink-3">This confirmation is valid for 5 minutes and only for this cart.</p>
        </div>
      ) : (
        <button disabled={pending || !!disabled} title={disabled} className={cx(btn.primary, "w-full !py-4 !text-[15px]", pending && "animate-pulse")}>
          {pending ? "Checking your order…" : `Proceed to place order · ${rupees(total)}`}
        </button>
      )}
    </form>
  );
}
