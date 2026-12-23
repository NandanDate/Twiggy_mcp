import { redirect } from "next/navigation";
import { LoginForm } from "@/app/ui/forms";
import { Card, Shell } from "@/app/ui/shell";
import { sessionUser } from "@/lib/auth/users";

export const metadata = { title: "Log in · Twiggy Genie" };

export default async function LoginPage() {
  if (await sessionUser()) redirect("/profile");
  return (
    <Shell title="Log in" signedIn={false}>
      <Card>
        <LoginForm />
      </Card>
    </Shell>
  );
}
