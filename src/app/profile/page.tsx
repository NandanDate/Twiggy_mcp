import { deleteToken } from "@/app/actions";
import { NewTokenForm, ProfileForm } from "@/app/ui/forms";
import { Card, Shell } from "@/app/ui/shell";
import { listTokens, requireSessionUser } from "@/lib/auth/users";

export const metadata = { title: "Profile · Twiggy Genie" };

const date = (d: Date | null) =>
  d ? d.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }) : "never";

export default async function ProfilePage() {
  const user = await requireSessionUser();
  const tokens = await listTokens(user.id);

  return (
    <Shell title="Your profile" signedIn>
      <Card title="Food preferences and delivery">
        <p className="mb-4 text-sm text-zinc-600">Signed in as {user.email}</p>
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
      </Card>

      <Card title="MCP access tokens">
        <p className="mb-4 text-sm text-zinc-600">
          Use a token as the bearer token to connect an AI assistant (Claude, Cursor, MCP Inspector) to{" "}
          <code className="rounded bg-zinc-100 px-1 font-mono text-xs">/mcp</code>. Each token acts as you: same
          diet, allergens, cart and orders.
        </p>
        <NewTokenForm />
        {tokens.length > 0 && (
          <ul className="mt-5 divide-y divide-zinc-200 border-t border-zinc-200">
            {tokens.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <p className="font-medium">{t.label || "Untitled token"}</p>
                  <p className="text-xs text-zinc-500">
                    Created {date(t.createdAt)} · last used {date(t.lastUsedAt)}
                  </p>
                </div>
                <form action={deleteToken}>
                  <input type="hidden" name="id" value={t.id} />
                  <button className="text-sm font-medium text-red-700 hover:underline">Revoke</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </Shell>
  );
}
