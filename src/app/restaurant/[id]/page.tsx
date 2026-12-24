import Link from "next/link";
import { notFound } from "next/navigation";
import { CartButton } from "@/app/ui/cart";
import { CartPanel } from "@/app/ui/cart-panel";
import { ButtonLink, FoodMark, Icon, Photo, Stars, Tag } from "@/app/ui/kit";
import { AppShell } from "@/app/ui/shell";
import { sessionUser } from "@/lib/auth/users";
import { restaurantMenu } from "@/lib/commerce/browse";
import { blockedReasons } from "@/lib/commerce/rules";
import { viewCart } from "@/lib/commerce/service";

const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const found = await restaurantMenu((await params).id);
  return { title: `${found?.restaurant.name ?? "Restaurant"} · Twiggy Genie` };
}

export default async function RestaurantPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, user] = await Promise.all([params, sessionUser()]);
  const found = await restaurantMenu(id);
  if (!found) notFound();
  const { restaurant: r, dishes } = found;
  const cart = user ? await viewCart(user) : null;
  const vegOnly = dishes.every((d) => d.vegType === "veg");

  return (
    <AppShell user={user} active="restaurants" aside={user ? <CartPanel cart={cart} /> : undefined}>
      <div className="mx-auto max-w-4xl">
        <Link href={`/?city=${r.city}#restaurants`} className="inline-flex items-center gap-1.5 text-sm font-bold text-ink-2 hover:text-brand-deep">
          <Icon name="arrow" className="size-4 rotate-180" /> Restaurants in {r.city}
        </Link>

        {/* Header: three of its dishes as a cover */}
        <header className="animate-rise mt-3 overflow-hidden rounded-[28px] bg-paper shadow-lift">
          <div className={`grid h-44 grid-cols-3 gap-0.5 sm:h-56 ${r.isOpen ? "" : "grayscale"}`}>
            {dishes.slice(0, 3).map((d) => (
              <Photo key={d.id} dish={d.name} sizes="(min-width: 640px) 300px, 34vw" zoom={false} className="h-full w-full" />
            ))}
          </div>
          <div className="flex flex-wrap items-start justify-between gap-4 p-5 sm:p-6">
            <div className="min-w-0">
              <h1 className="text-3xl font-extrabold tracking-[-0.03em]">{r.name}</h1>
              <p className="mt-1 text-[15px] text-ink-2">
                {r.cuisine} · {"₹".repeat(r.priceBand)} · {r.city}
              </p>
              <p className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-ink-3">
                <Tag tone={r.isOpen ? "ok" : "danger"}>{r.isOpen ? "Open now" : "Closed now"}</Tag>
                <span className="flex items-center gap-1">
                  <Icon name="clock" className="size-3.5" /> {r.openHours.replace("-", " to ")}
                </span>
                {vegOnly && <Tag tone="ok">Pure veg</Tag>}
              </p>
            </div>
            <div className="flex flex-col items-center rounded-2xl border border-rule px-3 py-2">
              <Stars value={r.rating} className="!text-sm" />
              <span className="mt-1 text-[11px] font-semibold text-ink-3">{dishes.length} dishes</span>
            </div>
          </div>
        </header>

        {!r.isOpen && (
          <p className="mt-4 rounded-2xl bg-danger-tint px-4 py-3 text-sm font-semibold text-danger">This restaurant is closed, so nothing here can be added to a cart right now.</p>
        )}
        {user && user.city !== r.city && (
          <p className="mt-4 rounded-2xl bg-sun-tint px-4 py-3 text-sm font-semibold text-[#7a4b00]">
            This restaurant is in {r.city} and your address is in {user.city}. You can still order, but delivery would take hours.
          </p>
        )}
        {!user && (
          <p className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-brand-tint px-4 py-3 text-sm font-semibold">
            Log in to add dishes. Your diet and allergies are checked on every add.
            <ButtonLink href="/login">Log in</ButtonLink>
          </p>
        )}

        <h2 className="mt-8 text-[22px] font-extrabold tracking-[-0.02em]">Menu</h2>
        <p className="text-sm text-ink-3">Best rated first{user ? ". Dishes that break your food rules are switched off." : "."}</p>
        <ul className="mt-3 divide-y divide-rule">
          {dishes.map((d) => {
            const blocked = user ? blockedReasons(user, d).map((x) => x.message).join(" ") : "";
            return (
              <li key={d.id} className="group flex items-start justify-between gap-5 py-6">
                <div className={`min-w-0 ${blocked ? "opacity-60" : ""}`}>
                  <FoodMark kind={d.vegType} />
                  <h3 className="mt-1 text-[17px] font-extrabold tracking-[-0.01em]">{d.name}</h3>
                  <p className="font-display text-[15px] font-bold tabular-nums">{rupees(d.price)}</p>
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-3">
                    <Stars value={d.rating} />
                    <span className="flex items-center gap-1">
                      <Icon name="clock" className="size-3.5" /> {d.prepMinutes} min
                    </span>
                    {d.spiceLevel > 0 && <span aria-label={`Spice ${d.spiceLevel} of 5`}>{"🌶️".repeat(Math.min(d.spiceLevel, 5))}</span>}
                    {d.jainFriendly && <span className="font-semibold text-veg">Jain-friendly</span>}
                  </p>
                  {d.allergens.length > 0 && <p className="mt-1 text-[13px] text-ink-3">Contains {d.allergens.join(", ").replace(/_/g, " ")}</p>}
                  {blocked && <p className="mt-1.5 text-[13px] font-semibold text-danger">{blocked}</p>}
                </div>
                <div className="relative shrink-0 pb-4">
                  <Photo dish={d.name} sizes="160px" className={`size-32 rounded-2xl shadow-soft sm:h-36 sm:w-40 ${blocked || !r.isOpen ? "grayscale" : ""}`} />
                  <span className="absolute inset-x-0 bottom-0 flex justify-center">
                    {user ? (
                      <CartButton dishId={d.id} name={d.name} label blocked={blocked || (r.isOpen ? undefined : `${r.name} is closed.`)} />
                    ) : (
                      <Link
                        href="/login"
                        aria-label={`Log in to add ${d.name}`}
                        className="flex h-9 items-center gap-1 rounded-xl border border-brand/30 bg-paper px-5 text-[13px] font-extrabold uppercase tracking-wide text-brand-deep shadow-lift"
                      >
                        Add <Icon name="plus" className="size-4" />
                      </Link>
                    )}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </AppShell>
  );
}
