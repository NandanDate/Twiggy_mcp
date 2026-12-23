import Link from "next/link";
import { logout } from "@/app/actions";
import { btn, ButtonLink, Logo } from "@/app/ui/kit";

const navLink =
  "rounded-ctl px-2.5 py-2 text-sm font-semibold text-ink-2 hover:bg-ground hover:text-ink sm:px-3";

export function Header({ signedIn }: { signedIn: boolean }) {
  return (
    <header className="sticky top-0 z-30 border-b-[1.5px] border-ink bg-paper">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Logo />
        <nav aria-label="Main" className="flex items-center gap-0.5 sm:gap-1.5">
          <Link href="/#restaurants" className={`${navLink} hidden sm:inline-block`}>
            Restaurants
          </Link>
          {signedIn ? (
            <>
              <Link href="/profile" className={navLink}>
                Profile
              </Link>
              <form action={logout}>
                <button className={navLink}>Log out</button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className={navLink}>
                Log in
              </Link>
              <ButtonLink href="/signup" className="!px-3 !py-2">
                Sign up
              </ButtonLink>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-auto border-t-[1.5px] border-ink bg-paper">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-[13px] text-ink-2 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>
          Twiggy Genie. Built for India AI Open, Round 2. Catalogue is sample data: 120 restaurants, 3,000 dishes.
        </p>
        <p className="flex gap-4">
          <a className={btn.link} href="https://github.com/NandanDate/Twiggy_mcp">
            Source
          </a>
          <Link className={btn.link} href="/profile">
            MCP tokens
          </Link>
        </p>
      </div>
    </footer>
  );
}

/** Page frame for app screens: header, dotted ground, titled content column, footer. */
export function Shell({
  title,
  lede,
  signedIn,
  wide,
  children,
}: {
  title: string;
  lede?: string;
  signedIn: boolean;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <>
      <Header signedIn={signedIn} />
      <main className="ground-grid flex-1">
        <div className={`mx-auto px-4 py-8 sm:px-6 sm:py-12 ${wide ? "max-w-6xl" : "max-w-xl"}`}>
          <div className="mb-6 sm:mb-8">
            <h1 className="text-[28px] font-extrabold leading-tight tracking-[-0.03em] sm:text-4xl">{title}</h1>
            {lede && <p className="mt-2 max-w-[60ch] text-[15px] leading-6 text-ink-2">{lede}</p>}
          </div>
          {children}
        </div>
      </main>
      <Footer />
    </>
  );
}
