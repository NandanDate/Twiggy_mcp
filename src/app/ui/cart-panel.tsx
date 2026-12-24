import { CartButton } from "@/app/ui/cart";
import { ButtonLink, Icon, Panel, Photo, Plate } from "@/app/ui/kit";
import type { viewCart } from "@/lib/commerce/service";

const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;

/** The signed-in user's cart, with minus and plus on each line. Shown beside the home page and restaurant menus. */
export function CartPanel({ cart }: { cart: Awaited<ReturnType<typeof viewCart>> | null }) {
  return (
    <Panel title="Your order" aside={cart?.restaurant?.name} className="animate-rise [animation-delay:100ms]">
            {cart && cart.items.length > 0 ? (
              <>
                <ul className="space-y-3">
                  {cart.items.map((i) => (
                    <li key={i.dish_id} className="flex items-center gap-3">
                      <Photo dish={i.name} sizes="48px" zoom={false} className="size-11 rounded-full" />
                      <div className="min-w-0 grow">
                        <p className="truncate text-sm font-bold">{i.name}</p>
                        <p className="text-[12px] tabular-nums text-ink-3">
                          {rupees(i.price)} × {i.quantity}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <CartButton dishId={i.dish_id} name={i.name} quantity={-1} small />
                        <span className="w-5 text-center text-sm font-extrabold tabular-nums">{i.quantity}</span>
                        <CartButton dishId={i.dish_id} name={i.name} small />
                      </div>
                    </li>
                  ))}
                </ul>
                {cart.warnings.map((w) => (
                  <p key={w} className="mt-3 rounded-xl bg-sun-tint px-3 py-2 text-[12px] font-semibold leading-4 text-[#7a4b00]">
                    {w.replace(/ Ask the user.*$/, "")}
                  </p>
                ))}
                <dl className="mt-4 space-y-1.5 border-t border-dashed border-rule pt-4 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-ink-3">Delivery time</dt>
                    <dd className="font-bold tabular-nums">{cart.eta_minutes} min</dd>
                  </div>
                  <div className="flex items-baseline justify-between">
                    <dt className="text-ink-3">Total</dt>
                    <dd className="font-display text-xl font-extrabold tabular-nums">{rupees(cart.total)}</dd>
                  </div>
                </dl>
                <ButtonLink href="/cart" className="mt-4 w-full">
                  View cart and checkout <Icon name="arrow" className="size-4" />
                </ButtonLink>
                <p className="mt-2.5 text-center text-[12px] leading-4 text-ink-3">Or ask Genie to place it. Nothing is ordered without your yes.</p>
              </>
            ) : (
              <div className="flex flex-col items-center rounded-2xl bg-ground px-4 py-7 text-center">
                <Plate emoji="🛍️" className="animate-float size-16 text-3xl" />
                <p className="mt-3 font-display text-base font-extrabold">Your cart is empty</p>
                <p className="mt-1 text-[13px] leading-5 text-ink-3">Tap + on a dish. Your food rules are checked on every add.</p>
              </div>
            )}
          </Panel>
  );
}
