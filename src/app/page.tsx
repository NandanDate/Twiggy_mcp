import Link from "next/link";
import { Card, Shell } from "@/app/ui/shell";
import { sessionUser } from "@/lib/auth/users";

export default async function Home() {
  const user = await sessionUser();
  return (
    <Shell title="Order food from any AI assistant" signedIn={!!user}>
      <Card>
        <p className="text-sm leading-6 text-zinc-700">
          Twiggy delivers in Bengaluru, Mumbai, Delhi, Hyderabad, Chennai and Pune. Tell Genie what you feel like
          eating, or connect your own assistant over MCP. Your diet, allergens and budget are enforced on every
          order.
        </p>
        <div className="mt-5 flex gap-3">
          {user ? (
            <Link
              href="/profile"
              className="rounded-md bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700"
            >
              Go to your profile
            </Link>
          ) : (
            <>
              <Link
                href="/signup"
                className="rounded-md bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700"
              >
                Create an account
              </Link>
              <Link
                href="/login"
                className="rounded-md border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-800 hover:bg-zinc-100"
              >
                Log in
              </Link>
            </>
          )}
        </div>
      </Card>
    </Shell>
  );
}
