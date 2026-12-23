import { headers } from "next/headers";
import { deleteToken } from "@/app/actions";
import { NewTokenForm, ProfileForm } from "@/app/ui/forms";
import { btn, FoodMark, Icon, type IconName, type MarkKind, Panel, Tag } from "@/app/ui/kit";
import { AppShell } from "@/app/ui/shell";
import { listTokens, requireSessionUser } from "@/lib/auth/users";

export const metadata = { title: "Profile · Twiggy Genie" };

const date = (d: Date | null) =>
  d ? d.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }) : "never";

const DIET: Record<string, { label: string; marks: MarkKind[] }> = {
  veg: { label: "Vegetarian", marks: ["veg"] },
  jain: { label: "Jain", marks: ["veg"] },
  eggetarian: { label: "Eggetarian", marks: ["veg", "egg"] },
  nonveg: { label: "Non-vegetarian", marks: ["veg", "egg", "nonveg"] },
};

function Row({ term, icon, children }: { term: string; icon: IconName; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-3.5">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-tint text-brand-deep">
        <Icon name={icon} className="size-[18px]" />
      </span>
      <div className="min-w-0">
        <dt className="text-[12px] font-bold text-ink-3">{term}</dt>
        <dd className="text-[15px] font-bold">{children}</dd>
      </div>
    </div>
  );
}

export default async function ProfilePage() {
  const user = await requireSessionUser();
  const tokens = await listTokens(user.id);
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const diet = DIET[user.diet];

  return (
    <AppShell user={user} active="profile">
      <div className="mx-auto max-w-6xl">
        <div className="animate-rise mb-6">
          <h1 className="text-[30px] font-extrabold leading-tight tracking-[-0.03em] sm:text-4xl">
            {user.name ? `Hello, ${user.name.split(" ")[0]}` : "Your profile"}
          </h1>
          <p className="mt-2 max-w-[60ch] text-[15px] leading-6 text-ink-2">
            Signed in as {user.email}. These rules apply to every order, in Genie and in any assistant you connect.
          </p>
        </div>

        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_23rem]">
          <Panel title="Food rules and delivery" className="animate-rise [animation-delay:80ms]">
            <ProfileForm
              values={{
                name: user.name ?? "",
                address: user.address,
                city: user.city,
                lat: user.lat,
                lng: user.lng,
                diet: user.diet,
                allergens: user.allergens,
                budget: user.budget,
              }}
            />
          </Panel>

          <div className="space-y-5 xl:sticky xl:top-7">
            <Panel title="What Genie enforces" aside={<Tag tone="ok">Saved</Tag>} className="animate-rise [animation-delay:160ms]">
              <dl className="-my-3.5 divide-y divide-rule">
                <Row term="Diet" icon="store">
                  <span className="flex items-center gap-2">
                    {diet.label}
                    <span className="flex gap-0.5">
                      {diet.marks.map((m) => (
                        <FoodMark key={m} kind={m} />
                      ))}
                    </span>
                  </span>
                </Row>
                <Row term="Never add" icon="lock">
                  {user.allergens.length ? (
                    <span className="mt-1 flex flex-wrap gap-1.5">
                      {user.allergens.map((a) => (
                        <Tag key={a} tone="danger">
                          {a.replace("_", " ")}
                        </Tag>
                      ))}
                    </span>
                  ) : (
                    <span className="font-normal text-ink-3">No allergens set</span>
                  )}
                </Row>
                <Row term="Ask again above" icon="bag">
                  <span className="tabular-nums">₹{Math.min(user.budget ?? 2000, 2000).toLocaleString("en-IN")}</span>
                  <span className="block text-[13px] font-normal text-ink-3">
                    {user.budget && user.budget < 2000 ? "Your budget" : "Limit for every account"}
                  </span>
                </Row>
                <Row term="Deliver to" icon="pin">
                  {user.address || `${user.city} city centre`}
                  <span className="block font-mono text-[12px] font-normal text-ink-3">
                    {user.city} · {user.lat.toFixed(4)}, {user.lng.toFixed(4)}
                  </span>
                </Row>
              </dl>
            </Panel>

            <Panel
              id="tokens"
              title="MCP access tokens"
              aside={`${tokens.length} active`}
              className="animate-rise [animation-delay:240ms]"
            >
              <p className="mb-4 text-sm leading-6 text-ink-2">
                Connect Claude, Cursor or MCP Inspector to{" "}
                <code className="rounded-md bg-ground px-1.5 py-0.5 font-mono text-[12px] text-ink">/mcp</code> with a
                token as the bearer. It acts as you: same rules, cart and orders.
              </p>
              <p className="mb-1.5 text-[13px] font-bold">Claude Code, in a terminal</p>
              <pre className="mb-4 overflow-x-auto rounded-ctl bg-ink p-3.5 font-mono text-[12px] leading-5 text-white">
                {`claude mcp add --transport http twiggy \\\n  ${origin}/mcp \\\n  --header "Authorization: Bearer YOUR_TOKEN"`}
              </pre>
              <NewTokenForm />
              {tokens.length > 0 && (
                <ul className="mt-5 divide-y divide-rule border-t border-rule">
                  {tokens.map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold">{t.label || "Untitled token"}</p>
                        <p className="text-[12px] leading-5 text-ink-3">
                          Created {date(t.createdAt)}
                          <br />
                          Last used {date(t.lastUsedAt)}
                        </p>
                      </div>
                      <form action={deleteToken}>
                        <input type="hidden" name="id" value={t.id} />
                        <button className={btn.danger} aria-label={`Revoke token ${t.label || "untitled"}`}>
                          Revoke
                        </button>
                      </form>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
