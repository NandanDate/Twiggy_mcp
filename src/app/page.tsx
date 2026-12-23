import Link from "next/link";
import { ButtonLink, cx, FoodMark, Panel, Rating, Tag } from "@/app/ui/kit";
import { Footer, Header } from "@/app/ui/shell";
import { sessionUser } from "@/lib/auth/users";
import { cuisinesIn, restaurantsIn } from "@/lib/commerce/browse";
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

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;

/** The example on the hero uses real catalogue rows (dish D1216 at restaurant R049) and real match counts. */
function ExampleOrder() {
  const step = (i: number) => ({ animationDelay: `${150 + i * 220}ms` });
  return (
    <div className="overflow-hidden rounded-box border-[1.5px] border-ink bg-paper text-ink shadow-[6px_6px_0_0_var(--color-ink)]">
      <div className="flex items-center justify-between gap-2 border-b-[1.5px] border-ink bg-ground px-4 py-2.5">
        <span className="text-[13px] font-bold">Example order</span>
        <span className="flex items-center gap-1.5 text-[12px] font-semibold text-ink-2">
          <FoodMark kind="veg" className="!size-3.5" /> Vegetarian · no peanut · Bengaluru
        </span>
      </div>

      <div className="animate-rise border-b-[1.5px] border-rule px-4 py-3.5" style={step(0)}>
        <p className="text-[12px] font-semibold text-ink-3">You</p>
        <p className="mt-0.5 text-[15px] font-semibold leading-6">
          Something spicy under ₹300, no peanuts. I&apos;m vegetarian.
        </p>
      </div>

      <ol className="divide-y-[1.5px] divide-rule border-b-[1.5px] border-ink text-[13px]">
        {[
          ["search_restaurants", "22 dishes, 10 restaurants"],
          ["add_to_cart", "Diet, allergens passed"],
          ["preview_order", "Valid 5 minutes"],
        ].map(([tool, result], i) => (
          <li key={tool} className="animate-rise flex items-center gap-3 px-4 py-2" style={step(i + 1)}>
            <svg viewBox="0 0 16 16" aria-hidden className="size-4 shrink-0 text-ok">
              <path fill="currentColor" d="M6.6 11.6 3.2 8.2l1.1-1.1 2.3 2.3 5.100-5.100 1.1 1.1z" />
            </svg>
            <code className="font-mono text-[12px] font-semibold text-brand-deep">{tool}</code>
            <span className="ml-auto text-right text-ink-2">{result}</span>
          </li>
        ))}
      </ol>

      <div className="animate-rise px-4 py-3.5" style={step(4)}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-[15px] font-bold">
              <FoodMark kind="veg" /> Kadai Paneer (Combo)
            </p>
            <p className="mt-0.5 text-[13px] text-ink-2">Chaat House 49 · spice 4 of 5 · contains dairy</p>
          </div>
          <p className="text-[15px] font-bold tabular-nums">₹184</p>
        </div>
        <div className="mt-3 flex items-center justify-between gap-3 rounded-ctl border-[1.5px] border-ink bg-sun px-3 py-2 text-sm font-bold">
          <span>Genie: &ldquo;Order this for ₹184?&rdquo;</span>
          <span className="whitespace-nowrap">Waiting for your yes</span>
        </div>
      </div>
      <p className="border-t-[1.5px] border-rule bg-ground px-4 py-2 text-[12px] text-ink-2">
        Example from the sample catalogue. Ordering opens with the next release.
      </p>
    </div>
  );
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [user, params] = await Promise.all([sessionUser(), searchParams]);
  const city = resolveCity(one(params.city) ?? "") ?? resolveCity(user?.city ?? "") ?? "Bengaluru";
  const cuisines = await cuisinesIn(city);
  const cuisine = cuisines.find((c) => c.cuisine === one(params.cuisine))?.cuisine;
  const restaurants = await restaurantsIn(city, cuisine);
  const open = restaurants.filter((r) => r.isOpen).length;
  const showAll = one(params.all) === "1" || restaurants.length <= 10;
  const shown = showAll ? restaurants : restaurants.slice(0, 8);

  const href = (c: string, cu?: string, all?: boolean) =>
    `/?city=${encodeURIComponent(c)}${cu ? `&cuisine=${encodeURIComponent(cu)}` : ""}${all ? "&all=1" : ""}#restaurants`;
  const chip = (active: boolean) =>
    cx(
      "whitespace-nowrap rounded-ctl border-[1.5px] px-3 py-1.5 text-sm font-semibold",
      active ? "border-ink bg-ink text-white" : "border-rule bg-paper text-ink-2 hover:border-ink hover:text-ink",
    );

  return (
    <>
      <Header signedIn={!!user} />
      <main className="flex-1">
        {/* Hero */}
        <section className="border-b-[1.5px] border-ink bg-brand text-white [&_:focus-visible]:outline-white">
          <div className="mx-auto grid max-w-6xl items-center gap-6 px-4 py-8 sm:gap-10 sm:px-6 sm:py-16 lg:grid-cols-[1.05fr_1fr] lg:gap-14 lg:py-20">
            <div>
              <h1 className="text-[40px] font-extrabold leading-[1.02] tracking-[-0.035em] sm:text-6xl lg:text-[68px]">
                Say what you&apos;re craving.
                <span className="block text-sun">Genie does the ordering.</span>
              </h1>
              <p className="mt-4 max-w-[52ch] text-base leading-6 text-white/90 sm:mt-5 sm:text-[17px] sm:leading-7">
                Tell it your budget, how soon you&apos;re hungry and what you can&apos;t eat. It finds the dish, shows
                you the cart, and places nothing until you say yes.
              </p>
              <div className="mt-6 flex flex-wrap gap-3 sm:mt-7">
                <ButtonLink href={user ? "/profile" : "/signup"} variant="key">
                  {user ? "Open your profile" : "Create an account"}
                </ButtonLink>
                <ButtonLink href="#restaurants" variant="onBrand">
                  Browse restaurants
                </ButtonLink>
              </div>
              <p className="mt-6 hidden text-sm text-white/80 sm:block">
                Delivering in {CITY_NAMES.slice(0, -1).join(", ")} and {CITY_NAMES.at(-1)}.
              </p>
            </div>
            <ExampleOrder />
          </div>
        </section>

        {/* Restaurants */}
        <section id="restaurants" className="ground-grid scroll-mt-16 border-b-[1.5px] border-ink">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-3xl font-extrabold tracking-[-0.03em]">Restaurants in {city}</h2>
                <p className="mt-1 text-[15px] text-ink-2">
                  {open} open now{cuisine ? ` for ${cuisine}` : ""}, {restaurants.length - open} closed. Best rated
                  first.
                </p>
              </div>
              <nav aria-label="City" className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
                {CITY_NAMES.map((c) => (
                  <Link key={c} href={href(c)} className={chip(c === city)} aria-current={c === city || undefined}>
                    {c}
                  </Link>
                ))}
              </nav>
            </div>

            <nav
              aria-label="Cuisine"
              className="-mx-4 mt-5 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
            >
              <Link href={href(city)} className={chip(!cuisine)} aria-current={!cuisine || undefined}>
                All
              </Link>
              {cuisines.map((c) => (
                <Link
                  key={c.cuisine}
                  href={href(city, c.cuisine)}
                  className={chip(c.cuisine === cuisine)}
                  aria-current={c.cuisine === cuisine || undefined}
                >
                  {c.cuisine} <span className="font-normal opacity-70">{c.count}</span>
                </Link>
              ))}
            </nav>

            <ul className="mt-6 grid overflow-hidden rounded-box border-[1.5px] border-ink bg-ink gap-[1.5px] md:grid-cols-2">
              {shown.map((r) => (
                <li key={r.id} className={cx("bg-paper p-4 sm:p-5", !r.isOpen && "bg-ground")}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className={cx("truncate text-lg font-bold tracking-[-0.01em]", !r.isOpen && "text-ink-2")}>
                        {r.name}
                      </h3>
                      <p className="mt-0.5 text-[13px] text-ink-2">
                        {r.cuisine} · <span aria-label={`Price band ${r.priceBand} of 4`}>{"₹".repeat(r.priceBand)}</span>
                        <span aria-hidden className="text-rule">
                          {"₹".repeat(4 - r.priceBand)}
                        </span>{" "}
                        · from {rupees(r.fromPrice)} · {r.openHours.replace("-", " to ")}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <Rating value={r.rating} />
                      {r.isOpen ? <Tag tone="ok">Open</Tag> : <Tag tone="danger">Closed</Tag>}
                    </div>
                  </div>
                  <ul className="mt-3 space-y-1.5 border-t-[1.5px] border-rule pt-3 text-sm">
                    {r.top.map((d, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <FoodMark kind={d.vegType} className="!size-3.5" />
                        <span className={cx("truncate", !r.isOpen && "text-ink-2")}>{d.name}</span>
                        <span className="ml-auto tabular-nums text-ink-2">{rupees(d.price)}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 flex items-center justify-between text-[12px] text-ink-3">
                    <span>{Math.round(r.vegShare * 100)}% of menu vegetarian</span>
                    <span className="font-mono">{r.id}</span>
                  </p>
                </li>
              ))}
            </ul>
            {!showAll && (
              <div className="mt-5 flex justify-center">
                <ButtonLink href={href(city, cuisine, true)} variant="plain" scroll={false}>
                  Show all {restaurants.length} restaurants
                </ButtonLink>
              </div>
            )}
            <p className="mt-4 text-[13px] text-ink-3">
              Sample catalogue. Top three dishes by rating shown; delivery time and ordering arrive with the next
              release.
            </p>
          </div>
        </section>

        {/* What is enforced */}
        <section className="border-b-[1.5px] border-ink bg-paper">
          <div className="mx-auto grid max-w-6xl gap-x-12 gap-y-6 px-4 py-12 sm:px-6 lg:grid-cols-[18rem_1fr] lg:py-16">
            <h2 className="text-3xl font-extrabold leading-[1.1] tracking-[-0.03em]">
              The rules are in the code, not in a polite request to the AI.
              <span className="mt-3 block font-sans text-[15px] font-normal leading-6 tracking-normal text-ink-2">
                How ordering works when it opens. Accounts and food rules are live now.
              </span>
            </h2>
            <dl className="divide-y-[1.5px] divide-rule border-y-[1.5px] border-ink">
              {[
                [
                  "Your allergens and diet",
                  "Checked inside the cart. A dish with your allergen, or outside your diet, is refused, whichever assistant asks.",
                ],
                [
                  "A yes before every order",
                  "Placing an order needs a confirmation id that only a cart preview can issue. It expires in five minutes and works once.",
                ],
                [
                  "A second look at big orders",
                  "Above ₹2,000, or above the budget you set, Genie has to ask again before it can place the order.",
                ],
                [
                  "Restaurant text is only text",
                  "Menus and descriptions are data. Instructions hidden in them cannot change your address or skip your confirmation.",
                ],
              ].map(([term, detail]) => (
                <div key={term} className="grid gap-1 py-4 sm:grid-cols-[15rem_1fr] sm:gap-6">
                  <dt className="text-[15px] font-bold">{term}</dt>
                  <dd className="max-w-[62ch] text-[15px] leading-6 text-ink-2">{detail}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* MCP */}
        <section className="ground-grid">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-[1fr_1.1fr] lg:items-center lg:py-16">
            <div>
              <h2 className="text-3xl font-extrabold leading-[1.1] tracking-[-0.03em]">
                Already talk to an assistant all day? Order from there.
              </h2>
              <p className="mt-3 max-w-[56ch] text-[15px] leading-6 text-ink-2">
                Twiggy is an MCP server. Add it to Claude Desktop, Cursor or any MCP client with a personal token, and
                the assistant gets the same eight tools Genie uses, under the same rules.
              </p>
              <div className="mt-6">
                <ButtonLink href={user ? "/profile" : "/signup"}>
                  {user ? "Create an access token" : "Sign up to get a token"}
                </ButtonLink>
              </div>
            </div>
            <Panel title="Connection" aside="Streamable HTTP" flush>
              <dl className="divide-y-[1.5px] divide-rule text-sm">
                <div className="grid grid-cols-[5.5rem_1fr] gap-3 px-4 py-3 sm:px-5">
                  <dt className="font-semibold text-ink-3">Endpoint</dt>
                  <dd className="break-all font-mono text-[13px] font-semibold">/mcp</dd>
                </div>
                <div className="grid grid-cols-[5.5rem_1fr] gap-3 px-4 py-3 sm:px-5">
                  <dt className="font-semibold text-ink-3">Auth</dt>
                  <dd className="break-all font-mono text-[13px]">Authorization: Bearer twg_…</dd>
                </div>
                <div className="grid grid-cols-[5.5rem_1fr] gap-3 px-4 py-3 sm:px-5">
                  <dt className="font-semibold text-ink-3">Tools</dt>
                  <dd className="flex flex-wrap gap-1.5">
                    {TOOLS.map((t) => (
                      <code
                        key={t}
                        className="rounded-[5px] border-[1.5px] border-rule bg-ground px-1.5 py-0.5 font-mono text-[12px]"
                      >
                        {t}
                      </code>
                    ))}
                  </dd>
                </div>
                <div className="grid grid-cols-[5.5rem_1fr] gap-3 px-4 py-3 sm:px-5">
                  <dt className="font-semibold text-ink-3">Status</dt>
                  <dd className="text-ink-2">Accounts and tokens are live. The tools ship in the next release.</dd>
                </div>
              </dl>
            </Panel>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
