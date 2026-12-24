import { headers } from "next/headers";
import { endGroupAction } from "@/app/group/actions";
import { Refresher, ShareLink, StartGroupForm } from "@/app/ui/group";
import { btn, ButtonLink, Panel, Plate, Tag } from "@/app/ui/kit";
import { AppShell } from "@/app/ui/shell";
import { requireSessionUser } from "@/lib/auth/users";
import { restaurantsIn } from "@/lib/commerce/browse";
import { groupOfHost, groupPicks } from "@/lib/commerce/group";
import { viewCart } from "@/lib/commerce/service";

export const metadata = { title: "Group order · Twiggy Genie" };
const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export default async function GroupPage() {
  const user = await requireSessionUser();
  const found = await groupOfHost(user);

  if (!found) {
    const open = (await restaurantsIn(user.city)).filter((r) => r.isOpen);
    return (
      <AppShell user={user} active="group">
        <div className="mx-auto max-w-2xl">
          <h1 className="animate-rise text-3xl font-extrabold tracking-[-0.03em]">Order together</h1>
          <p className="mt-1 text-[15px] leading-6 text-ink-2">
            Pick a restaurant and share the link. Friends add their own dishes without an account, each checked against their own diet and
            allergies. You place one order for everyone.
          </p>
          <Panel title="Start a group order" className="mt-6">
            <StartGroupForm restaurants={open.map((r) => ({ id: r.id, name: r.name, cuisine: r.cuisine }))} />
          </Panel>
        </div>
      </AppShell>
    );
  }

  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const [people, cart] = await Promise.all([groupPicks(found.group.id), viewCart(user)]);
  const mine = cart.items.filter((i) => !("added_by" in i) || (i.added_by as string[]).includes("host"));
  return (
    <AppShell user={user} active="group">
      <Refresher />
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="animate-rise brand-surface rounded-box p-6 text-white shadow-glow">
          <p className="text-[13px] font-bold uppercase tracking-wider text-white/80">Group order open</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-[-0.03em]">{found.restaurant.name}</h1>
          <p className="mt-1 text-sm text-white/85">Share this link. Anyone with it can add dishes until you place or end the order.</p>
          <div className="mt-4 rounded-2xl bg-white p-2.5">
            <ShareLink url={`${origin}/group/${found.group.shareCode}`} />
          </div>
        </div>

        <Panel title="Who is having what" aside={<Tag tone="brand">{people.length} joined</Tag>}>
          {people.length === 0 && mine.length === 0 ? (
            <div className="flex flex-col items-center py-6 text-center">
              <Plate emoji="👋" className="animate-float size-16 text-3xl" />
              <p className="mt-3 text-sm text-ink-3">Nobody has joined yet. Picks show up here on their own.</p>
            </div>
          ) : (
            <ul className="divide-y divide-rule">
              {mine.length > 0 && (
                <li className="py-3">
                  <p className="text-sm font-extrabold">You</p>
                  <p className="text-sm text-ink-2">{mine.map((i) => i.name).join(", ")}</p>
                </li>
              )}
              {people.map((p) => (
                <li key={p.id} className="flex items-start justify-between gap-4 py-3">
                  <span className="min-w-0">
                    <span className="block text-sm font-extrabold">{p.name}</span>
                    <span className="text-sm text-ink-2">{p.items.length ? p.items.map((i) => `${i.quantity} × ${i.name}`).join(", ") : "Still choosing"}</span>
                  </span>
                  <span className="text-sm font-bold tabular-nums">{rupees(p.total)}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex items-baseline justify-between border-t border-dashed border-rule pt-4">
            <span className="text-sm text-ink-3">Total for everyone</span>
            <span className="font-display text-2xl font-extrabold tabular-nums">{rupees(cart.total)}</span>
          </div>
          {cart.warnings.map((w) => (
            <p key={w} className="mt-3 rounded-xl bg-sun-tint px-3 py-2 text-[13px] font-semibold text-[#7a4b00]">
              {w.replace(/ Ask the user.*$/, "")}
            </p>
          ))}
        </Panel>

        <div className="flex flex-wrap items-center gap-3">
          <ButtonLink href="/chat">Ask Genie to place it</ButtonLink>
          <ButtonLink href={`/group/${found.group.shareCode}`} variant="plain">
            Add my own dishes
          </ButtonLink>
          <form action={endGroupAction} className="ml-auto">
            <button className={btn.danger}>End group order</button>
          </form>
        </div>
        <p className="text-[13px] text-ink-3">Only you can place the order. Genie shows the full preview and waits for your yes, as always.</p>
      </div>
    </AppShell>
  );
}
