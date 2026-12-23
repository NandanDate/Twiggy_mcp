import Link from "next/link";
import { logout } from "@/app/actions";

export function Shell({
  title,
  signedIn,
  children,
}: {
  title: string;
  signedIn: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-full flex-1 bg-zinc-50 text-zinc-900">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <Link href="/" className="font-display text-lg font-bold text-orange-600">
            Twiggy Genie
          </Link>
          <nav className="flex items-center gap-4 text-sm">
            {signedIn ? (
              <>
                <Link href="/profile" className="text-zinc-700 hover:underline">
                  Profile
                </Link>
                <form action={logout}>
                  <button className="text-zinc-700 hover:underline">Log out</button>
                </form>
              </>
            ) : (
              <>
                <Link href="/login" className="text-zinc-700 hover:underline">
                  Log in
                </Link>
                <Link href="/signup" className="text-zinc-700 hover:underline">
                  Sign up
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-8">
        <h1 className="mb-6 text-2xl font-semibold">{title}</h1>
        {children}
      </main>
    </div>
  );
}

export function Card({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <section className="mb-6 rounded-lg border border-zinc-200 bg-white p-5">
      {title && <h2 className="mb-4 text-base font-semibold">{title}</h2>}
      {children}
    </section>
  );
}
