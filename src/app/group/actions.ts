"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireSessionUser } from "@/lib/auth/users";
import { endGroup, joinGroup, JoinInput, setGroupItem, startGroup } from "@/lib/commerce/group";
import { CommerceError } from "@/lib/commerce/rules";
import { rateLimit } from "@/lib/rate-limit";

export type GroupState = { error?: string } | undefined;


const message = (e: unknown) => {
  if (e instanceof CommerceError) return e.message;
  throw e;
};

export async function startGroupAction(_prev: GroupState, form: FormData): Promise<GroupState> {
  const user = await requireSessionUser();
  try {
    await startGroup(user, String(form.get("restaurant_id") ?? ""));
  } catch (e) {
    return { error: message(e) };
  }
  revalidatePath("/group");
}

export async function endGroupAction() {
  await endGroup(await requireSessionUser());
  revalidatePath("/group");
}

export async function joinAction(code: string, _prev: GroupState, form: FormData): Promise<GroupState> {
  // Open to anyone with the link, so it is rate-limited.
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  if (!rateLimit(`group-join:${ip}`, 20, 60_000)) return { error: "Too many tries. Wait a minute." };
  const input = JoinInput.safeParse({ name: form.get("name"), diet: form.get("diet"), allergens: form.getAll("allergens").map(String) });
  if (!input.success) return { error: input.error.issues[0]?.message ?? "Check the form." };
  let memberId: string;
  try {
    memberId = await joinGroup(code, input.data);
  } catch (e) {
    return { error: message(e) };
  }
  // The guest's credential for this group order, in its own httpOnly cookie.
  (await cookies()).set(`gm_${code}`, memberId, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 86_400, path: "/" });
  redirect(`/group/${code}`);
}

export async function pickAction(code: string, _prev: GroupState, form: FormData): Promise<GroupState> {
  try {
    await setGroupItem(code, (await cookies()).get(`gm_${code}`)?.value ?? "", String(form.get("dish_id") ?? ""), form.get("change") === "-1" ? -1 : 1);
  } catch (e) {
    return { error: message(e) };
  }
  revalidatePath(`/group/${code}`);
}
