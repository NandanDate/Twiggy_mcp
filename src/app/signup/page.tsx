import { redirect } from "next/navigation";
import { SignupForm } from "@/app/ui/forms";
import { AuthShell } from "@/app/ui/shell";
import { sessionUser } from "@/lib/auth/users";

export const metadata = { title: "Sign up · Twiggy Genie" };

export default async function SignupPage() {
  if (await sessionUser()) redirect("/profile");
  return (
    <AuthShell>
      <h1 className="animate-rise text-[32px] font-extrabold leading-tight tracking-[-0.03em] sm:text-4xl">
        Create your account
      </h1>
      <p className="animate-rise mt-2 text-[15px] leading-6 text-ink-2" style={{ animationDelay: "80ms" }}>
        Tell us once what you eat and what you can&apos;t. Genie and every assistant you connect will stick to it.
      </p>
      <SignupForm />
    </AuthShell>
  );
}
