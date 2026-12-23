import { deleteToken } from "@/app/actions";
import { NewTokenForm, ProfileForm } from "@/app/ui/forms";
import { btn, FoodMark, type MarkKind, Panel, Tag } from "@/app/ui/kit";
import { Shell } from "@/app/ui/shell";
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

function Row({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_1fr] items-start gap-3 px-4 py-3 sm:px-5">
      <dt className="text-[13px] font-semibold text-ink-3">{term}</dt>
      <dd className="min-w-0 text-[15px] font-semibold">{children}</dd>
    </div>
  );
}

export default async function ProfilePage() {
  const user = await requireSessionUser();
  const tokens = await listTokens(user.id);
  const diet = DIET[user.diet];

  return (
    <Shell
      wide
      title={user.name ? `Hello, ${user.name.split(" ")[0]}` : "Your profile"}
      lede={`Signed in as ${user.email}. These rules apply to every order, in Genie and in any assistant you connect.`}
      signedIn
    >
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <Panel title="Food preferences and delivery" flush>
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

        <div className="space-y-5 lg:sticky lg:top-[5.5rem]">
          <Panel title="What Genie enforces" aside="Saved" flush>
            <dl className="divide-y-[1.5px] divide-rule">
              <Row term="Diet">
                <span className="flex items-center gap-2">
                  {diet.label}
                  <span className="flex gap-0.5">
                    {diet.marks.map((m) => (
                      <FoodMark key={m} kind={m} />
                    ))}
                  </span>
                </span>
              </Row>
              <Row term="Never add">
                {user.allergens.length ? (
                  <span className="flex flex-wrap gap-1.5">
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
              <Row term="Ask above">
                <span className="tabular-nums">
                  ₹{Math.min(user.budget ?? 2000, 2000).toLocaleString("en-IN")}
                </span>
                <span className="block text-[13px] font-normal text-ink-3">
                  {user.budget && user.budget < 2000 ? "Your budget" : "Limit for every account"}
                </span>
              </Row>
              <Row term="Deliver to">
                {user.address || `${user.city} city centre`}
                <span className="block font-mono text-[12px] font-normal text-ink-3">
                  {user.city} · {user.lat.toFixed(4)}, {user.lng.toFixed(4)}
                </span>
              </Row>
            </dl>
          </Panel>

          <Panel title="MCP access tokens" aside={`${tokens.length} active`}>
            <p className="mb-4 text-sm leading-6 text-ink-2">
              Connect Claude, Cursor or MCP Inspector to{" "}
              <code className="rounded-[4px] border border-rule bg-ground px-1 py-0.5 font-mono text-[12px] text-ink">
                /mcp
              </code>{" "}
              with a token as the bearer. It acts as you: same rules, cart and orders.
            </p>
            <NewTokenForm />
            {tokens.length > 0 && (
              <ul className="mt-5 divide-y-[1.5px] divide-rule border-t-[1.5px] border-ink">
                {tokens.map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{t.label || "Untitled token"}</p>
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
    </Shell>
  );
}
