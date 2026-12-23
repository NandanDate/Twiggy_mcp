import { redirect } from "next/navigation";
import { SignupForm } from "@/app/ui/forms";
import { Panel } from "@/app/ui/kit";
import { Shell } from "@/app/ui/shell";
import { sessionUser } from "@/lib/auth/users";

export const metadata = { title: "Sign up · Twiggy Genie" };

export default async function SignupPage() {
  if (await sessionUser()) redirect("/profile");
  return (
    <Shell
      title="Create your account"
      lede="Tell us once what you eat and what you can't. Genie and every assistant you connect will stick to it."
      signedIn={false}
    >
      <Panel title="Account, delivery and food rules" flush>
        <SignupForm />
      </Panel>
    </Shell>
  );
}
