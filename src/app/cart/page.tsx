import Link from "next/link";
import { cartClear } from "@/app/actions";
import { CartButton } from "@/app/ui/cart";
import { Checkout } from "@/app/ui/checkout";
import { ButtonLink, FoodMark, Icon, Panel, Photo } from "@/app/ui/kit";
import { AppShell } from "@/app/ui/shell";
import { requireSessionUser } from "@/lib/auth/users";
import { viewCart } from "@/lib/commerce/service";

export const metadata = { title: "Cart · Twiggy Genie" };

const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export default async function CartPage() {
  const user = await requireSessionUser();
  const cart = await viewCart(user);

  if (!cart.restaurant || cart.items.length === 0) {
    return (
      <AppShell user={user} active="cart">
        <div className="mx-auto flex max-w-md flex-col items-center pt-16 text-center">
          <Photo dish="Veg Thali" sizes="176px" zoom={false} className="animate-float size-44 rounded-full shadow-lift ring-8 ring-paper" />
          <h1 className="mt-7 text-2xl font-extrabold tracking-[-0.02em]">Your cart is empty</h1>
          <p className="mt-1.5 text-[15px] text-ink-2">Add dishes from a restaurant, or tell Genie what you feel like eating.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <ButtonLink href="/#restaurants">Browse restaurants</ButtonLink>
            <ButtonLink href="/chat" variant="plain">Ask Genie</ButtonLink>
          </div>
        </div>
      </AppShell>
    );
  }

  // The API allows ordering across cities (delivery time just becomes hours), so the page says so plainly.
  const far = (cart.eta_minutes ?? 0) > 120;
  const eta = far ? `${Math.round((cart.eta_minutes ?? 0) / 60)} hours` : `${cart.eta_minutes} min`;
  const blocked = cart.items.some((i) => !i.allowed);
  const cannotOrder = !cart.restaurant.is_open ? `${cart.restaurant.name} is closed.` : blocked ? "Remove the dishes that break your food rules first." : undefined;
  // Amount and budget notes are asked again at the confirm step; here only the blocking ones are shown.
  const problems = cart.warnings.filter((w) => !w.startsWith("Total"));

  const aside = (
    <>
      <Panel title="Bill details" className="animate-rise">
        <dl className="space-y-2.5 text-sm">
          {cart.items.map((i) => (
            <div key={i.dish_id} className="flex justify-between gap-3">
              <dt className="min-w-0 truncate text-ink-2">
                {i.quantity} × {i.name}
              </dt>
              <dd className="shrink-0 tabular-nums">{rupees(i.line_total)}</dd>
            </div>
          ))}
          <div className="flex items-baseline justify-between border-t border-dashed border-rule pt-3">
            <dt className="font-extrabold">To pay</dt>
            <dd className="font-display text-2xl font-extrabold tabular-nums">{rupees(cart.total)}</dd>
          </div>
        </dl>
        <p className="mt-1 text-[12px] text-ink-3">Item prices only. This demo adds no delivery fee or tax.</p>
        {user.budget != null && cart.total > user.budget && (
          <p className="mt-3 rounded-xl bg-sun-tint px-3 py-2 text-[12px] font-semibold leading-4 text-[#7a4b00]">
            This is above your budget of {rupees(user.budget)}. You will be asked to confirm it.
          </p>
        )}
        <Checkout total={cart.total} budget={user.budget} disabled={cannotOrder} />
        {cannotOrder && <p className="mt-2 text-center text-[13px] font-semibold text-danger">{cannotOrder}</p>}
      </Panel>

      <Panel title="Deliver to" aside={<Link href="/profile" className="font-bold text-brand-deep hover:underline">Change</Link>} className="animate-rise [animation-delay:100ms]">
        <p className="flex items-start gap-3 text-sm">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-tint text-brand-deep"><Icon name="pin" className="size-[18px]" /></span>
          <span>
            <span className="block font-bold">{cart.address}</span>
            {cart.eta_minutes != null && <span className={far ? "font-semibold text-danger" : "text-ink-3"}>About {eta} after you order</span>}
          </span>
        </p>
        <p className="mt-3 text-[12px] leading-4 text-ink-3">The address always comes from your profile. Nothing else can change it.</p>
      </Panel>
    </>
  );

  return (
    <AppShell user={user} active="cart" aside={aside}>
      <div className="mx-auto max-w-3xl">
        <h1 className="animate-rise text-3xl font-extrabold tracking-[-0.03em]">Your cart</h1>

        <section className="animate-rise mt-5 overflow-hidden rounded-box bg-paper shadow-soft">
          <header className="flex items-center gap-4 border-b border-rule p-4 sm:p-5">
            <Photo dish={cart.items[0].name} sizes="64px" zoom={false} className="size-14 rounded-2xl" />
            <div className="min-w-0 grow">
              <Link href={`/restaurant/${cart.restaurant.id}`} className="block truncate text-lg font-extrabold tracking-[-0.01em] hover:text-brand-deep">
                {cart.restaurant.name}
              </Link>
              <p className="text-[13px] text-ink-3">
                {cart.item_count} {cart.item_count === 1 ? "item" : "items"} · one restaurant per order
              </p>
            </div>
            <form action={cartClear}>
              <button className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-[13px] font-bold text-ink-3 transition-colors hover:bg-danger-tint hover:text-danger">
                <Icon name="trash" className="size-4" /> Clear
              </button>
            </form>
          </header>

          <ul className="divide-y divide-rule">
            {cart.items.map((i) => {
              const guestsOnly = "added_by" in i && i.added_by && !i.added_by.includes("host");
              return (
                <li key={i.dish_id} className="flex items-center gap-3.5 p-4 sm:px-5">
                  <Photo dish={i.name} sizes="72px" zoom={false} className="size-12 sm:size-16 rounded-2xl" />
                  <div className="min-w-0 grow">
                    <p className="flex items-center gap-1.5 text-[15px] font-extrabold">
                      <FoodMark kind={i.veg_type} className="!size-3.5" />
                      <span className="truncate">{i.name}</span>
                    </p>
                    <p className="text-[13px] tabular-nums text-ink-3">{rupees(i.price)}{i.quantity > 1 ? ` × ${i.quantity} = ${rupees(i.line_total)}` : ""}</p>
                    {"added_by" in i && i.added_by && <p className="text-[12px] text-ink-3">Added by {i.added_by.join(", ").replace("host", "you")}</p>}
                    {!i.allowed && <p className="mt-0.5 text-[12px] font-semibold text-danger">{i.blocked_reasons.map((r) => r.message).join(" ")}</p>}
                  </div>
                  {guestsOnly ? (
                    <span className="text-sm font-extrabold tabular-nums">× {i.quantity}</span>
                  ) : (
                    <div className="flex items-center gap-1 rounded-xl border border-brand/30 bg-brand-tint p-1 shadow-soft">
                      <CartButton dishId={i.dish_id} name={i.name} quantity={-1} small />
                      <span className="w-6 text-center text-sm font-extrabold tabular-nums text-brand-deep">{i.quantity}</span>
                      <CartButton dishId={i.dish_id} name={i.name} small />
                    </div>
                  )}
                  <span className="hidden w-16 shrink-0 sm:block text-right font-display text-[15px] font-extrabold tabular-nums">{rupees(i.line_total)}</span>
                </li>
              );
            })}
          </ul>

          <Link href={`/restaurant/${cart.restaurant.id}`} className="flex items-center gap-2 border-t border-rule p-4 text-sm font-bold text-brand-deep transition-colors hover:bg-brand-tint sm:px-5">
            <Icon name="plus" className="size-4" /> Add more items from {cart.restaurant.name}
          </Link>
        </section>

        {far && (
          <p className="mt-4 rounded-2xl bg-sun-tint px-4 py-3 text-sm font-semibold text-[#7a4b00]">
            {cart.restaurant.name} is not in your city, so delivery would take about {eta}. Pick a restaurant in {user.city} for a normal delivery time.
          </p>
        )}
        {problems.map((w) => (
          <p key={w} className="mt-4 rounded-2xl bg-danger-tint px-4 py-3 text-sm font-semibold text-danger">{w}</p>
        ))}
        <p className="mt-4 text-[13px] text-ink-3">
          Ordering here follows the same rules as Genie and the MCP tools: your diet and allergies are checked again, and nothing is placed until you confirm.
        </p>
      </div>
    </AppShell>
  );
}
