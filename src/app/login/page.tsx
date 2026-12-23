import { redirect } from "next/navigation";
import { LoginForm } from "@/app/ui/forms";
import { Panel, Tag } from "@/app/ui/kit";
import { Shell } from "@/app/ui/shell";
import { sessionUser } from "@/lib/auth/users";

export const metadata = { title: "Log in · Twiggy Genie" };

export default async function LoginPage() {
  if (await sessionUser()) redirect("/profile");
  return (
    <Shell title="Log in" lede="Your diet, allergens, cart and orders are tied to your account." signedIn={false}>
      <Panel title="Email and password" flush>
        <LoginForm />
      </Panel>
      <Panel title="Just looking?" className="mt-5">
        <p className="text-sm leading-6 text-ink-2">Two demo accounts are open to everyone. Password for both:</p>
        <p className="mt-1 font-mono text-sm font-semibold">twiggy-demo</p>
        <dl className="mt-4 divide-y-[1.5px] divide-rule border-y-[1.5px] border-rule text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <dt className="font-mono text-[13px]">veg@twiggy.demo</dt>
            <dd className="flex gap-1.5">
              <Tag tone="ok">Vegetarian</Tag>
              <Tag tone="danger">No peanut</Tag>
              <Tag>Bengaluru</Tag>
            </dd>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <dt className="font-mono text-[13px]">nonveg@twiggy.demo</dt>
            <dd className="flex gap-1.5">
              <Tag>Non-vegetarian</Tag>
              <Tag>Mumbai</Tag>
            </dd>
          </div>
        </dl>
      </Panel>
    </Shell>
  );
}
