"use client";

import { useActionState } from "react";
import { cartEdit } from "@/app/actions";
import { cx, Icon } from "@/app/ui/kit";

/** Add (or remove, with quantity -1) one dish. Shows why when the cart refuses. */
export function CartButton({
  dishId,
  name,
  quantity = 1,
  blocked,
  small,
  label,
}: {
  dishId: string;
  name: string;
  quantity?: 1 | -1;
  /** Reason this dish breaks the user's food rules, if any. */
  blocked?: string;
  small?: boolean;
  /** Show a wide "ADD" pill instead of the round plus. */
  label?: boolean;
}) {
  const [state, action, pending] = useActionState(cartEdit, undefined);
  const other = state?.ok === "DIFFERENT_RESTAURANT";
  return (
    <form action={action} className="relative">
      <input type="hidden" name="dish_id" value={dishId} />
      <input type="hidden" name="quantity" value={quantity} />
      {other && <input type="hidden" name="replace_cart" value="1" />}
      <button
        disabled={pending || !!blocked}
        aria-label={blocked ? `${name} cannot be added: ${blocked}` : `${quantity > 0 ? "Add" : "Remove one"} ${name}`}
        title={blocked}
        className={cx(
          "grid place-items-center rounded-xl font-bold transition-transform duration-200 hover:scale-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100",
          small
            ? "size-7 bg-brand-tint text-brand-deep"
            : label
              ? "h-9 gap-1 border border-brand/30 bg-paper px-5 text-[13px] font-extrabold uppercase tracking-wide text-brand-deep shadow-lift !flex items-center"
              : "size-9 bg-brand text-white shadow-glow disabled:shadow-none",
          pending && "animate-pulse",
        )}
      >
        {label && "Add"}
        {quantity > 0 ? <Icon name="plus" className={small || label ? "size-4" : "size-[18px]"} /> : <span aria-hidden className="text-lg leading-none">−</span>}
      </button>
      {state?.error && (
        <p role="alert" className="animate-rise absolute bottom-full right-0 z-10 mb-2 w-56 rounded-xl bg-ink px-3 py-2 text-[12px] font-semibold leading-4 text-white shadow-lift">
          {state.error}
          {other && " Tap + again to start a new cart."}
        </p>
      )}
    </form>
  );
}
