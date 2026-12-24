import { OrderCard } from "@/app/ui/chat";
import { ButtonLink, Plate } from "@/app/ui/kit";
import { AppShell } from "@/app/ui/shell";
import { requireSessionUser } from "@/lib/auth/users";
import { listOrders } from "@/lib/commerce/service";

export const metadata = { title: "Orders · Twiggy Genie" };

export default async function OrdersPage() {
  const user = await requireSessionUser();
  const { orders } = await listOrders(user, 20);
  return (
    <AppShell user={user} active="orders">
      <div className="mx-auto max-w-3xl">
        <h1 className="animate-rise text-3xl font-extrabold tracking-[-0.03em]">Your orders</h1>
        <p className="mt-1 text-[15px] text-ink-2">Orders in progress update live. Placed here or from any assistant over MCP.</p>
        {orders.length ? (
          <div className="mt-6 space-y-4">
            {orders.map((o) => (
              <OrderCard key={o.id} initial={o} detailed />
            ))}
          </div>
        ) : (
          <div className="mt-6 flex flex-col items-center rounded-box border border-rule bg-paper px-6 py-12 text-center shadow-soft">
            <Plate emoji="🛵" className="animate-float size-20 text-4xl" />
            <p className="mt-4 font-display text-xl font-extrabold">No orders yet</p>
            <p className="mt-1 max-w-sm text-sm text-ink-3">Ask Genie for something to eat. Your orders and their live status show up here.</p>
            <ButtonLink href="/chat" className="mt-5">
              Ask Genie
            </ButtonLink>
          </div>
        )}
      </div>
    </AppShell>
  );
}
