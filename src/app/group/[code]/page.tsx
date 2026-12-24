import { cookies } from "next/headers";
import { JoinForm, PickButtons, Refresher } from "@/app/ui/group";
import { ButtonLink, FoodMark, foodEmoji, Panel, Plate, Tag } from "@/app/ui/kit";
import { AppShell } from "@/app/ui/shell";
import { sessionUser } from "@/lib/auth/users";
import { groupByCode, groupMenu, groupPicks, memberOf } from "@/lib/commerce/group";

export const metadata = { title: "Group order · Twiggy Genie" };
const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export default async function GuestPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const [user, found] = await Promise.all([sessionUser(), groupByCode(code)]);

  if (!found) {
    return (
      <AppShell user={user} active="group">
        <div className="mx-auto flex max-w-md flex-col items-center pt-16 text-center">
          <Plate emoji="🍽️" className="size-20 text-4xl" />
          <h1 className="mt-5 text-2xl font-extrabold">This group order has ended</h1>
          <p className="mt-2 text-sm text-ink-3">It was placed or closed by the host. Ask them for a new link.</p>
          <ButtonLink href="/" className="mt-5">
            Go to Twiggy
          </ButtonLink>
        </div>
      </AppShell>
    );
  }

  const member = await memberOf(code, (await cookies()).get(`gm_${code}`)?.value);
  if (!member) {
    return (
      <AppShell user={user} active="group">
        <div className="mx-auto max-w-xl">
          <p className="animate-rise text-[13px] font-bold uppercase tracking-wider text-brand-deep">{found.host || "A friend"} is ordering from</p>
          <h1 className="animate-rise text-3xl font-extrabold tracking-[-0.03em]">{found.restaurant.name}</h1>
          <p className="mt-1 text-[15px] text-ink-2">Add what you want. No account needed. The menu is checked against what you tell us here.</p>
          <Panel title="Join the order" className="mt-6">
            <JoinForm code={code} />
          </Panel>
        </div>
      </AppShell>
    );
  }

  const [menu, people] = await Promise.all([groupMenu(code, member.id), groupPicks(found.group.id)]);
  const me = people.find((p) => p.id === member.id);
  const aside = (
    <Panel title="Everyone's picks" aside={<Tag tone="brand">{people.length} joined</Tag>}>
      <ul className="divide-y divide-rule">
        {people.map((p) => (
          <li key={p.id} className="py-2.5">
            <p className="text-sm font-extrabold">{p.id === member.id ? `${p.name} (you)` : p.name}</p>
            <p className="text-[13px] text-ink-2">{p.items.length ? p.items.map((i) => `${i.quantity} × ${i.name}`).join(", ") : "Still choosing"}</p>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[13px] leading-5 text-ink-3">{found.host || "The host"} places the order for everyone.</p>
    </Panel>
  );

  return (
    <AppShell user={user} active="group" aside={aside}>
      <Refresher seconds={8} />
      <div className="mx-auto max-w-3xl">
        <p className="text-[13px] font-bold uppercase tracking-wider text-brand-deep">Group order · {member.name}</p>
        <h1 className="text-3xl font-extrabold tracking-[-0.03em]">{found.restaurant.name}</h1>
        <p className="mt-1 text-[15px] text-ink-2">
          Your picks: <strong className="tabular-nums">{rupees(me?.total ?? 0)}</strong>. Dishes that do not fit your diet or allergies are switched off.
        </p>
        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {menu.map((d) => (
            <li key={d.id} className={`flex items-center gap-3 rounded-box border border-rule bg-paper p-3.5 shadow-soft ${d.allowed ? "" : "opacity-60"}`}>
              <Plate emoji={foodEmoji(d.name)} className="size-12 text-2xl" />
              <span className="min-w-0 grow">
                <span className="flex items-center gap-1.5 text-sm font-bold">
                  <FoodMark kind={d.veg_type} className="!size-3.5" />
                  <span className="truncate">{d.name}</span>
                </span>
                <span className="block text-[13px] tabular-nums text-ink-3">{rupees(d.price)}</span>
                {!d.allowed && <span className="block text-[12px] font-semibold text-danger">{d.blocked_reason}</span>}
              </span>
              <PickButtons code={code} dishId={d.id} name={d.name} quantity={d.quantity} blocked={d.blocked_reason} />
            </li>
          ))}
        </ul>
      </div>
    </AppShell>
  );
}
