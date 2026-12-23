import Link from "next/link";
import { CartRail, Chat } from "@/app/ui/chat";
import { Panel, Tag } from "@/app/ui/kit";
import { AppShell } from "@/app/ui/shell";
import { requireSessionUser } from "@/lib/auth/users";

export const metadata = { title: "Genie · Twiggy Genie" };

const DIET: Record<string, string> = { veg: "Vegetarian", jain: "Jain", eggetarian: "Eggetarian", nonveg: "Non-vegetarian" };

export default async function ChatPage() {
  const user = await requireSessionUser();
  const aside = (
    <>
      <CartRail />
      <Panel
        title="Genie sticks to"
        aside={
          <Link href="/profile" className="font-bold text-brand-deep hover:underline">
            Edit
          </Link>
        }
      >
        <div className="flex flex-wrap gap-1.5">
          <Tag tone="ok">{DIET[user.diet]}</Tag>
          {user.allergens.map((a) => (
            <Tag key={a} tone="danger">
              No {a.replace("_", " ")}
            </Tag>
          ))}
          <Tag tone="sun">Asks again above ₹{Math.min(user.budget ?? 2000, 2000).toLocaleString("en-IN")}</Tag>
          <Tag>{user.address || `${user.city} city centre`}</Tag>
        </div>
        <p className="mt-3 text-[13px] leading-5 text-ink-3">
          These are checked in code on every tool call. Open any step in the chat to see what was sent and what came back.
        </p>
      </Panel>
    </>
  );
  return (
    <AppShell user={user} active="chat" aside={aside}>
      <Chat name={user.name} />
    </AppShell>
  );
}
