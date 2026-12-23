import Link from "next/link";
import { ButtonLink, cuisineEmoji, cx, foodEmoji, FoodMark, Icon, Panel, Plate, Rating, Tag } from "@/app/ui/kit";
import { FloatingPlates, OrderDemo } from "@/app/ui/scene";
import { CartButton } from "@/app/ui/cart";
import { AppShell, Avatar } from "@/app/ui/shell";
import { sessionUser } from "@/lib/auth/users";
import { cuisinesIn, popularDishes, restaurantsIn } from "@/lib/commerce/browse";
import { blockedReasons } from "@/lib/commerce/rules";
import { viewCart } from "@/lib/commerce/service";
import { CITY_NAMES, resolveCity } from "@/lib/profile";

const TOOLS = [
  "search_restaurants",
  "get_menu",
  "add_to_cart",
  "view_cart",
  "preview_order",
  "place_order",
  "track_order",
  "cancel_order",
];

const DIET_LABEL: Record<string, string> = {
  veg: "Vegetarian",
  jain: "Jain",
  eggetarian: "Eggetarian",
  nonveg: "Non-vegetarian",
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;
const stagger = (i: number) => ({ animationDelay: `${Math.min(i, 8) * 60}ms` });

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }).format(new Date()));
  return h < 5 ? "Late night cravings" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : h < 22 ? "Good evening" : "Late night cravings";
}

function SectionHead({ title, note, children }: { title: string; note?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-[22px] font-extrabold tracking-[-0.02em]">{title}</h2>
        {note && <p className="mt-0.5 text-sm text-ink-3">{note}</p>}
      </div>
      {children}
    </div>
  );
}

export default async function Home({ searchParams }: PageProps<"/">) {
  const [params, user] = await Promise.all([searchParams, sessionUser()]);
  const city = resolveCity(one(params.city) ?? "") ?? user?.city ?? CITY_NAMES[0];
  const q = (one(params.q) ?? "").trim().slice(0, 60) || undefined;
  const cuisines = await cuisinesIn(city);
  const cuisine = cuisines.find((c) => c.cuisine === one(params.cuisine))?.cuisine;
  const [restaurants, dishes, cart] = await Promise.all([
    restaurantsIn(city, cuisine, q),
    popularDishes(city, cuisine, q),
    user ? viewCart(user) : null,
  ]);
  const open = restaurants.filter((r) => r.isOpen).length;
  const showAll = one(params.all) === "1" || restaurants.length <= 8;
  const shown = showAll ? restaurants : restaurants.slice(0, 6);

  const href = (o: { city?: string; cuisine?: string; q?: string; all?: boolean }, hash = "") => {
    const p = new URLSearchParams();
    p.set("city", o.city ?? city);
    if (o.cuisine) p.set("cuisine", o.cuisine);
    if (o.q) p.set("q", o.q);
    if (o.all) p.set("all", "1");
    return `/?${p}${hash}`;
  };

  const aside = (
    <>
      {user ? (
        <>
          <Panel title="Your food rules" aside={<Link href="/profile" className="font-bold text-brand-deep hover:underline">Edit</Link>} className="animate-rise">
            <ul className="space-y-3 text-sm">
              <li className="flex items-center gap-3">
                <span className="grid size-9 place-items-center rounded-full bg-brand-tint text-brand-deep"><Icon name="store" className="size-[18px]" /></span>
                <span className="font-bold">{DIET_LABEL[user.diet]}</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-tint text-brand-deep"><Icon name="lock" className="size-[18px]" /></span>
                {user.allergens.length ? (
                  <span className="flex flex-wrap gap-1.5">
                    {user.allergens.map((a) => (
                      <Tag key={a} tone="danger">No {a.replace("_", " ")}</Tag>
                    ))}
                  </span>
                ) : (
                  <span className="text-ink-3">No allergens set</span>
                )}
              </li>
              <li className="flex items-center gap-3">
                <span className="grid size-9 place-items-center rounded-full bg-brand-tint text-brand-deep"><Icon name="bag" className="size-[18px]" /></span>
                <span>
                  <span className="font-bold tabular-nums">Ask again above {rupees(Math.min(user.budget ?? 2000, 2000))}</span>
                </span>
              </li>
              <li className="flex items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-tint text-brand-deep"><Icon name="pin" className="size-[18px]" /></span>
                <span className="min-w-0 truncate font-bold">{user.address || `${user.city} city centre`}</span>
              </li>
            </ul>
          </Panel>

          <Panel title="Your order" aside={cart?.restaurant?.name} className="animate-rise [animation-delay:100ms]">
            {cart && cart.items.length > 0 ? (
              <>
                <ul className="space-y-3">
                  {cart.items.map((i) => (
                    <li key={i.dish_id} className="flex items-center gap-3">
                      <Plate emoji={foodEmoji(i.name)} className="size-11 text-xl" />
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
                <p className="mt-3 text-[12px] leading-4 text-ink-3">
                  Preview and confirm work over the API today. The checkout screen arrives with Genie chat.
                </p>
              </>
            ) : (
              <div className="flex flex-col items-center rounded-2xl bg-ground px-4 py-7 text-center">
                <Plate emoji="🛍️" className="animate-float size-16 text-3xl" />
                <p className="mt-3 font-display text-base font-extrabold">Your cart is empty</p>
                <p className="mt-1 text-[13px] leading-5 text-ink-3">Tap + on a dish. Your food rules are checked on every add.</p>
              </div>
            )}
          </Panel>
        </>
      ) : (
        <div className="animate-rise">
          <h2 className="mb-3 text-lg font-extrabold tracking-[-0.02em]">How Genie orders</h2>
          <OrderDemo className="border border-rule !shadow-soft" />
        </div>
      )}

      <Panel title="Order from your assistant" className="animate-rise [animation-delay:200ms]">
        <p className="text-sm leading-6 text-ink-2">
          Twiggy is an MCP server at{" "}
          <code className="rounded-md bg-ground px-1.5 py-0.5 font-mono text-[12px] text-ink">/mcp</code>. Claude, Cursor
          or ChatGPT get these eight tools, under your rules.
        </p>
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {TOOLS.map((t) => (
            <li key={t} className="rounded-full bg-ground px-2.5 py-1 font-mono text-[11px] font-semibold text-ink-2">
              {t}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[13px] leading-5 text-ink-3">Live now. Create a token, add the server to your client, and order by chat.</p>
        <ButtonLink href={user ? "/profile#tokens" : "/signup"} variant="plain" className="mt-4 w-full">
          <Icon name="key" className="size-4" />
          {user ? "Manage tokens" : "Sign up to get a token"}
        </ButtonLink>
      </Panel>
    </>
  );

  return (
    <AppShell user={user} active="home" aside={aside}>
      {/* Top bar: greeting, search, account */}
      <div className="animate-rise flex flex-wrap items-center gap-4">
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-ink-3">{greeting()}</p>
          <h1 className="truncate text-2xl font-extrabold tracking-[-0.02em]">
            {user ? `Welcome back${user.name ? `, ${user.name.split(" ")[0]}` : ""}` : "Hungry? Just say it."}
          </h1>
        </div>
        <form action="/" className="relative order-last w-full sm:order-none sm:ml-auto sm:w-80">
          <input type="hidden" name="city" value={city} />
          {cuisine && <input type="hidden" name="cuisine" value={cuisine} />}
          <Icon name="search" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-3" />
          <input
            name="q"
            type="search"
            defaultValue={q}
            aria-label={`Search dishes and restaurants in ${city}`}
            placeholder="Search dishes or restaurants"
            className="w-full rounded-full border border-rule bg-paper py-3 pl-12 pr-4 text-[15px] shadow-soft transition-[border-color,box-shadow] placeholder:text-ink-3 focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand-tint"
          />
        </form>
        <div className="ml-auto hidden items-center gap-2 sm:ml-0 lg:flex">
          {user ? (
            <Avatar user={user} />
          ) : (
            <>
              <ButtonLink href="/login" variant="plain">Log in</ButtonLink>
              <ButtonLink href="/signup">Sign up</ButtonLink>
            </>
          )}
        </div>
      </div>

      {/* Banner */}
      <section className="brand-surface animate-rise relative mt-6 overflow-hidden rounded-[28px] px-6 py-9 text-white shadow-lift [animation-delay:80ms] sm:px-10 sm:py-12">
        <FloatingPlates />
        <div className="relative max-w-xl md:max-w-[54%]">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-[13px] font-bold backdrop-blur">
            <Icon name="spark" className="size-4 text-sun" /> Meet Genie, your ordering agent
          </p>
          <h2 className="mt-4 text-[34px] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-5xl">
            Say what you&apos;re craving. <span className="text-sun">Genie does the ordering.</span>
          </h2>
          <p className="mt-4 text-base leading-7 text-white/90">
            Tell it your budget, how soon you&apos;re hungry and what you can&apos;t eat. It finds the dish, shows you the
            cart, and places nothing until you say yes.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <ButtonLink href={user ? "/profile" : "/signup"} variant="key">
              {user ? "Edit your food rules" : "Create an account"}
            </ButtonLink>
            <ButtonLink href="#restaurants" variant="onBrand">
              Browse restaurants <Icon name="arrow" className="size-4" />
            </ButtonLink>
          </div>
        </div>
      </section>

      {/* City and cuisine */}
      <section className="mt-9" aria-labelledby="cat">
        <SectionHead title="Category" note={`What ${city} is cooking`}>
          <nav aria-label="City" className="flex flex-wrap gap-1.5">
            {CITY_NAMES.map((c) => (
              <Link
                key={c}
                href={href({ city: c })}
                scroll={false}
                aria-current={c === city ? "true" : undefined}
                className={cx(
                  "rounded-full px-3.5 py-2 text-[13px] font-bold transition-colors",
                  c === city ? "bg-ink text-white" : "bg-paper text-ink-2 shadow-soft hover:bg-brand-tint hover:text-brand-deep",
                )}
              >
                {c}
              </Link>
            ))}
          </nav>
        </SectionHead>
        <h2 id="cat" className="sr-only">Cuisines</h2>
        <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 min-[1700px]:grid-cols-6">
          {[{ cuisine: "", count: cuisines.reduce((n, c) => n + c.count, 0) }, ...cuisines].map((c, i) => {
            const on = (cuisine ?? "") === c.cuisine;
            return (
              <Link
                key={c.cuisine || "all"}
                href={href({ cuisine: c.cuisine || undefined, q })}
                scroll={false}
                aria-current={on ? "true" : undefined}
                style={stagger(i)}
                className={cx(
                  "animate-rise group flex w-28 shrink-0 flex-col items-center rounded-box border p-4 text-center transition-[transform,box-shadow,border-color,background-color] duration-200 hover:-translate-y-1 hover:shadow-lift sm:w-auto",
                  on ? "border-brand bg-brand-tint shadow-soft" : "border-rule bg-paper shadow-soft",
                )}
              >
                <span aria-hidden className="text-4xl transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110">
                  {c.cuisine ? cuisineEmoji(c.cuisine) : "🍽️"}
                </span>
                <span className="mt-2 text-sm font-extrabold">{c.cuisine || "All"}</span>
                <span className="text-[12px] text-ink-3">{c.count} places</span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Popular dishes */}
      {dishes.length > 0 && (
        <section className="mt-8">
          <SectionHead
            title={q ? `Dishes matching “${q}”` : "Popular dishes"}
            note={`Best rated at open restaurants${cuisine ? `, ${cuisine}` : ""}`}
          />
          <ul className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
            {dishes.map((d, i) => (
              <li
                key={d.id}
                style={stagger(i)}
                className="animate-rise group flex gap-4 rounded-box border border-rule bg-paper p-4 shadow-soft transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-lift"
              >
                <Plate emoji={foodEmoji(d.name)} className="size-20 text-[2.6rem] transition-transform duration-300 group-hover:rotate-6 group-hover:scale-105" />
                <div className="flex min-w-0 grow flex-col">
                  <div className="flex items-center gap-2">
                    <Rating value={d.rating} />
                    <span className="flex items-center gap-1 text-[12px] text-ink-3">
                      <Icon name="clock" className="size-3.5" /> {d.prepMinutes} min prep
                    </span>
                  </div>
                  <p className="mt-1.5 flex items-center gap-1.5 text-[15px] font-extrabold">
                    <FoodMark kind={d.vegType} className="!size-3.5" />
                    <span className="truncate">{d.name}</span>
                  </p>
                  <p className="truncate text-[13px] text-ink-3">{d.restaurant}</p>
                  <div className="mt-auto flex items-center justify-between pt-2">
                    <span className="font-display text-lg font-extrabold tabular-nums">{rupees(d.price)}</span>
{user ? (
                      <CartButton
                        dishId={d.id}
                        name={d.name}
                        blocked={blockedReasons(user, d).map((r) => r.message).join(" ") || undefined}
                      />
                    ) : (
                      <Link
                        href="/login"
                        aria-label={`Log in to add ${d.name}`}
                        className="grid size-9 place-items-center rounded-xl bg-brand text-white shadow-glow transition-transform hover:scale-110"
                      >
                        <Icon name="plus" className="size-[18px]" />
                      </Link>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Restaurants */}
      <section id="restaurants" className="mt-9 scroll-mt-6">
        <SectionHead
          title={`Restaurants in ${city}`}
          note={
            restaurants.length
              ? `${open} open now${restaurants.length - open ? `, ${restaurants.length - open} closed` : ""}. Best rated first.`
              : undefined
          }
        >
          {(q || cuisine) && (
            <Link href={href({})} scroll={false} className="text-sm font-bold text-brand-deep hover:underline">
              Clear filters
            </Link>
          )}
        </SectionHead>

        {restaurants.length === 0 ? (
          <div className="rounded-box border border-rule bg-paper p-10 text-center shadow-soft">
            <Plate emoji="🔍" className="mx-auto size-16 text-3xl" />
            <p className="mt-3 font-display text-lg font-extrabold">Nothing matches in {city}</p>
            <p className="mt-1 text-sm text-ink-3">Try another dish, cuisine or city.</p>
          </div>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {shown.map((r, i) => (
              <li
                key={r.id}
                style={stagger(i)}
                className={cx(
                  "animate-rise rounded-box border border-rule bg-paper p-5 shadow-soft transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-lift",
                  !r.isOpen && "opacity-70",
                )}
              >
                <div className="flex items-start gap-3.5">
                  <Plate emoji={cuisineEmoji(r.cuisine)} className="size-14 text-3xl" />
                  <div className="min-w-0 grow">
                    <h3 className="truncate text-[17px] font-extrabold tracking-[-0.01em]">{r.name}</h3>
                    <p className="truncate text-[13px] text-ink-3">
                      {r.cuisine} · <span aria-label={`Price band ${r.priceBand} of 4`}>{"₹".repeat(r.priceBand)}</span> · from{" "}
                      {rupees(r.fromPrice)}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <Rating value={r.rating} />
                    <Tag tone={r.isOpen ? "ok" : "danger"}>{r.isOpen ? "Open" : "Closed"}</Tag>
                  </div>
                </div>

                <ul className="mt-4 space-y-2 rounded-2xl bg-ground p-3.5 text-sm">
                  {r.top.map((d) => (
                    <li key={d.name} className="flex items-center gap-2">
                      <FoodMark kind={d.vegType} className="!size-3.5" />
                      <span className="min-w-0 grow truncate">{d.name}</span>
                      <span className="font-bold tabular-nums">{rupees(d.price)}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 flex items-center gap-3 text-[12px] text-ink-3">
                  <span className="flex items-center gap-1">
                    <Icon name="clock" className="size-3.5" /> {r.openHours.replace("-", " to ")}
                  </span>
                  <span className="ml-auto whitespace-nowrap">{Math.round(r.vegShare * 100)}% veg</span>
                  <span aria-hidden className="h-1.5 w-16 overflow-hidden rounded-full bg-rule">
                    <span className="block h-full rounded-full bg-veg" style={{ width: `${Math.round(r.vegShare * 100)}%` }} />
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}

        {!showAll && (
          <div className="mt-6 flex justify-center">
            <ButtonLink href={href({ cuisine, q, all: true }, "#restaurants")} variant="plain" scroll={false}>
              Show all {restaurants.length} restaurants
            </ButtonLink>
          </div>
        )}
        <p className="mt-6 text-[13px] text-ink-3">
          Sample catalogue: 120 restaurants, 3,000 dishes. Built for India AI Open, Round 2.{" "}
          <a className="font-bold text-brand-deep hover:underline" href="https://github.com/NandanDate/Twiggy_mcp">
            Source
          </a>
        </p>
      </section>
    </AppShell>
  );
}
