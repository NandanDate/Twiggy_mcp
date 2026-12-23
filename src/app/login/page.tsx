import { redirect } from "next/navigation";
import { LoginForm } from "@/app/ui/forms";
import { AuthShell } from "@/app/ui/shell";
import { sessionUser } from "@/lib/auth/users";

export const metadata = { title: "Log in · Twiggy Genie" };

export default async function LoginPage() {
  if (await sessionUser()) redirect("/profile");
  return (
    <AuthShell>
      <h1 className="animate-rise text-[32px] font-extrabold leading-tight tracking-[-0.03em] sm:text-4xl">
        Log in to your account
      </h1>
      <p className="animate-rise mt-2 text-[15px] leading-6 text-ink-2" style={{ animationDelay: "80ms" }}>
        Welcome back. Try a demo account in one click, or use your email.
      </p>
      <LoginForm />
    </AuthShell>
  );
}
