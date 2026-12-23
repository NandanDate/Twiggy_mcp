import { redirect } from "next/navigation";
import { SignupForm } from "@/app/ui/forms";
import { Card, Shell } from "@/app/ui/shell";
import { sessionUser } from "@/lib/auth/users";

export const metadata = { title: "Sign up · Twiggy Genie" };

export default async function SignupPage() {
  if (await sessionUser()) redirect("/profile");
  return (
    <Shell title="Create your account" signedIn={false}>
      <Card>
        <SignupForm />
      </Card>
    </Shell>
  );
}
