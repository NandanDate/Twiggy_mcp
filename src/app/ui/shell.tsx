import Link from "next/link";
import { Suspense } from "react";
import { logout } from "@/app/actions";
import { ButtonLink, cx, Icon, type IconName, Logo, Tag } from "@/app/ui/kit";
import { GenieScene } from "@/app/ui/scene";
import { sessionUser } from "@/lib/auth/users";
import { viewCart } from "@/lib/commerce/service";

type Section = "home" | "restaurants" | "chat" | "cart" | "orders" | "group" | "profile" | "tokens";
type ShellUser = { name: string | null; email: string | null } | null;

const NAV: { key: string; label: string; icon: IconName; href?: string; auth?: boolean }[] = [
  { key: "home", label: "Overview", icon: "home", href: "/" },
  { key: "restaurants", label: "Restaurants", icon: "store", href: "/#restaurants" },
  { key: "chat", label: "Genie chat", icon: "chat", href: "/chat" },
  { key: "cart", label: "Cart", icon: "cart", href: "/cart", auth: true },
  { key: "orders", label: "Orders", icon: "bag", href: "/orders" },
  { key: "group", label: "Group order", icon: "plus", href: "/group" },
  { key: "profile", label: "Food rules", icon: "user", href: "/profile", auth: true },
  { key: "tokens", label: "MCP tokens", icon: "key", href: "/profile#tokens", auth: true },
];

/** Number of items in the signed-in user's cart, shown on the Cart tab. Streams in; shows nothing for an empty cart. */
async function CartCount({ className }: { className?: string }) {
  const user = await sessionUser();
  const count = user ? (await viewCart(user)).item_count : 0;
  if (!count) return null;
  return (
    <span aria-label={`${count} items in cart`} className={cx("grid min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-extrabold tabular-nums leading-5", className)}>
      {count}
    </span>
  );
}

const initial = (u: NonNullable<ShellUser>) => (u.name || u.email || "?").trim()[0].toUpperCase();

function Sidebar({ user, active }: { user: ShellUser; active: Section }) {
  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-rule bg-paper p-5 lg:flex">
      <Logo />
      <nav aria-label="Main" className="mt-8 space-y-1">
        {NAV.filter((n) => !n.auth || user).map((n) => {
          const on = n.key === active;
          const inner = (
            <>
              <Icon name={n.icon} />
              <span className="grow">{n.label}</span>
              {n.key === "cart" && (
                <Suspense>
                  <CartCount className={on ? "bg-white text-brand-deep" : "bg-brand text-white"} />
                </Suspense>
              )}
              {!n.href && <Tag className="!px-2 !py-0.5 !text-[11px]">Soon</Tag>}
            </>
          );
          const cls = cx(
            "flex items-center gap-3 rounded-ctl px-3.5 py-3 text-sm font-bold transition-colors duration-200",
            on ? "bg-brand text-white shadow-glow" : "text-ink-2",
            !on && n.href && "hover:bg-brand-tint hover:text-brand-deep",
          );
          return n.href ? (
            <Link key={n.key} href={n.href} aria-current={on ? "page" : undefined} className={cls}>
              {inner}
            </Link>
          ) : (
            <span key={n.key} aria-disabled className={cx(cls, "cursor-default opacity-70")}>
              {inner}
            </span>
          );
        })}
      </nav>

      <div className="brand-surface mt-auto rounded-box p-4 text-white">
        <p className="font-display text-[15px] font-extrabold leading-5">Order from Claude, Cursor or ChatGPT</p>
        <p className="mt-1 text-[13px] leading-5 text-white/85">Twiggy is an MCP server. Same rules, same cart.</p>
        <ButtonLink href={user ? "/profile#tokens" : "/signup"} variant="key" className="mt-3 !px-3.5 !py-2.5 !text-[13px]">
          {user ? "Get a token" : "Create account"}
        </ButtonLink>
      </div>

      {user ? (
        <form action={logout} className="mt-3">
          <button className="flex w-full items-center gap-3 rounded-ctl px-3.5 py-3 text-sm font-bold text-ink-2 transition-colors hover:bg-ground hover:text-ink">
            <Icon name="logout" />
            Log out
          </button>
        </form>
      ) : (
        <Link href="/login" className="mt-3 flex items-center gap-3 rounded-ctl px-3.5 py-3 text-sm font-bold text-ink-2 transition-colors hover:bg-ground hover:text-ink">
          <Icon name="user" />
          Log in
        </Link>
      )}
    </aside>
  );
}

function MobileTabs({ user, active }: { user: ShellUser; active: Section }) {
  const tabs: { key: string; label: string; icon: IconName; href: string }[] = [
    { key: "home", label: "Home", icon: "home", href: "/" },
    { key: "chat", label: "Genie", icon: "chat", href: "/chat" },
    ...(user ? [{ key: "cart", label: "Cart", icon: "cart" as const, href: "/cart" }] : []),
    user
      ? { key: "profile", label: "Rules", icon: "user", href: "/profile" }
      : { key: "login", label: "Log in", icon: "user", href: "/login" },
  ];
  return (
    <nav aria-label="Main" className="fixed inset-x-3 bottom-3 z-40 flex justify-around rounded-full border border-rule bg-paper/95 p-1.5 shadow-lift backdrop-blur lg:hidden">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={t.key === active ? "page" : undefined}
          className={cx(
            "flex flex-1 items-center justify-center gap-1.5 rounded-full px-2 py-2.5 text-[13px] font-bold",
            t.key === active ? "bg-brand text-white" : "text-ink-2",
          )}
        >
          <Icon name={t.icon} className="size-[18px]" />
          {t.label}
          {t.key === "cart" && (
            <Suspense>
              <CartCount className={t.key === active ? "bg-white text-brand-deep" : "bg-brand text-white"} />
            </Suspense>
          )}
        </Link>
      ))}
    </nav>
  );
}

/** App frame: sidebar, main column and an optional right rail (stacks under main below xl). */
export function AppShell({
  user,
  active,
  aside,
  children,
}: {
  user: ShellUser;
  active: Section;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh">
      <Sidebar user={user} active={active} />
      <div className="flex min-w-0 flex-1 flex-col xl:flex-row">
        <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
          <div className="mb-5 flex items-center justify-between lg:hidden">
            <Logo />
            {user ? (
              <Link href="/profile" aria-label="Your profile" className="grid size-10 place-items-center rounded-full bg-brand font-display font-extrabold text-white">
                {initial(user)}
              </Link>
            ) : (
              <ButtonLink href="/signup" className="!px-4 !py-2.5">
                Sign up
              </ButtonLink>
            )}
          </div>
          {children}
        </main>
        {aside && (
          <aside className="space-y-5 px-4 pb-28 sm:px-6 lg:px-8 xl:sticky xl:top-0 xl:h-dvh xl:w-[360px] xl:shrink-0 xl:overflow-y-auto xl:border-l xl:border-rule xl:bg-paper xl:px-5 xl:py-7">
            {aside}
          </aside>
        )}
        {!aside && <div className="h-24 lg:hidden" />}
      </div>
      <MobileTabs user={user} active={active} />
    </div>
  );
}

export function Avatar({ user }: { user: NonNullable<ShellUser> }) {
  return (
    <Link
      href="/profile"
      aria-label="Your profile"
      className="grid size-11 shrink-0 place-items-center rounded-full bg-brand font-display text-lg font-extrabold text-white shadow-glow transition-transform hover:scale-105"
    >
      {initial(user)}
    </Link>
  );
}

const CAPTIONS = [
  ["Order with one sentence.", "Say your budget, your hunger and what you can't eat."],
  ["Your food rules are enforced in code.", "A dish with your allergen never reaches the cart."],
  ["Nothing is placed without your yes.", "Every order needs a confirmation only you can give."],
];

/** Split screen for log in and sign up: form on the left, animated brand panel on the right. */
export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh bg-paper lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="relative flex flex-col overflow-hidden px-5 py-7 sm:px-10 lg:px-14">
        <div aria-hidden className="animate-drift absolute -left-24 -top-24 size-72 rounded-full bg-brand-tint blur-3xl" />
        <div className="relative">
          <Logo />
        </div>
        <div className="relative mx-auto my-auto w-full max-w-[440px] py-10">{children}</div>
      </div>

      <div className="hidden p-3 lg:block">
        <div className="brand-surface sticky top-3 flex h-[calc(100dvh-1.5rem)] flex-col justify-center overflow-hidden rounded-[30px] px-10 py-12 text-white">
          <GenieScene />
          <div className="relative mx-auto mt-10 h-[5.5rem] w-full max-w-md text-center">
            {CAPTIONS.map(([title, text], i) => (
              <div key={title} className="animate-caption absolute inset-0" style={{ animationDelay: `${i * 4}s` }}>
                <p className="font-display text-2xl font-extrabold tracking-[-0.02em]">{title}</p>
                <p className="mt-2 text-[15px] leading-6 text-white/85">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
