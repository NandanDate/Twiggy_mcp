"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import { hashPassword, verifyPassword } from "@/lib/auth/crypto";
import { createSession, deleteSession } from "@/lib/auth/session";
import { issueToken, requireSessionUser, revokeToken, userByEmail } from "@/lib/auth/users";
import { Credentials, ProfileInput, withCoordinates } from "@/lib/profile";

export type FormState = { error?: string; ok?: string; token?: string } | undefined;

const firstError = (e: z.ZodError) => e.issues[0]?.message ?? "Invalid input.";
const text = (form: FormData, name: string) => String(form.get(name) ?? "");
const optionalNumber = (form: FormData, name: string) => {
  const v = text(form, name).trim();
  return v === "" ? null : Number(v);
};

function profileFromForm(form: FormData) {
  return ProfileInput.safeParse({
    name: text(form, "name"),
    address: text(form, "address"),
    city: text(form, "city"),
    lat: optionalNumber(form, "lat"),
    lng: optionalNumber(form, "lng"),
    diet: text(form, "diet"),
    allergens: [...form.getAll("allergens").map(String), ...text(form, "other_allergens").split(",")].filter(
      (a) => a.trim() !== "",
    ),
    budget: optionalNumber(form, "budget"),
  });
}

// A fixed hash to verify against when the email is unknown, so both cases take the same time.
const DUMMY_HASH = hashPassword("not-a-real-password");

export async function signup(_prev: FormState, form: FormData): Promise<FormState> {
  const creds = Credentials.safeParse({ email: text(form, "email"), password: text(form, "password") });
  if (!creds.success) return { error: firstError(creds.error) };
  const profile = profileFromForm(form);
  if (!profile.success) return { error: firstError(profile.error) };

  const [user] = await db
    .insert(users)
    .values({
      ...withCoordinates(profile.data),
      email: creds.data.email,
      passwordHash: await hashPassword(creds.data.password),
    })
    .onConflictDoNothing({ target: users.email })
    .returning({ id: users.id });
  if (!user) return { error: "An account with this email already exists. Log in instead." };

  await createSession(user.id);
  redirect("/profile");
}

export async function login(_prev: FormState, form: FormData): Promise<FormState> {
  const creds = Credentials.safeParse({ email: text(form, "email"), password: text(form, "password") });
  // Same message for a malformed email, an unknown email and a wrong password.
  const invalid = { error: "Wrong email or password." };
  if (!creds.success) return invalid;

  const user = await userByEmail(creds.data.email);
  const ok = await verifyPassword(creds.data.password, user?.passwordHash ?? (await DUMMY_HASH));
  if (!user || !ok) return invalid;

  await createSession(user.id);
  redirect("/profile");
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}

export async function saveProfile(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireSessionUser();
  const profile = profileFromForm(form);
  if (!profile.success) return { error: firstError(profile.error) };
  await db.update(users).set(withCoordinates(profile.data)).where(eq(users.id, user.id));
  revalidatePath("/profile");
  return { ok: "Profile saved." };
}

export async function createToken(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireSessionUser();
  const label = text(form, "label").trim().slice(0, 60);
  const token = await issueToken(user.id, label);
  revalidatePath("/profile");
  return { token };
}

export async function deleteToken(form: FormData) {
  const user = await requireSessionUser();
  const id = z.uuid().safeParse(form.get("id"));
  if (id.success) await revokeToken(user.id, id.data);
  revalidatePath("/profile");
}

/** Cart edit from the home page. Rules are enforced by the commerce service, the same one the API and MCP use. */
export async function cartEdit(_prev: FormState, form: FormData): Promise<FormState> {
  const user = await requireSessionUser();
  const { addToCart } = await import("@/lib/commerce/service");
  const { CommerceError } = await import("@/lib/commerce/rules");
  const { AddToCartInput, parse } = await import("@/lib/commerce/schemas");
  try {
    await addToCart(
      user,
      parse(AddToCartInput, {
        dish_id: text(form, "dish_id"),
        quantity: Number(text(form, "quantity") || 1),
        replace_cart: form.get("replace_cart") === "1",
      }),
    );
  } catch (e) {
    if (e instanceof CommerceError) {
      return { error: e.code === "DIFFERENT_RESTAURANT" ? "Your cart has dishes from another restaurant." : e.message, ok: e.code };
    }
    throw e;
  }
  revalidatePath("/", "layout");
  return undefined;
}

export type CheckoutState =
  | {
      error?: string;
      preview?: { confirmation_id: string; total: number; address: string; eta_minutes: number | null; requires_ack: string[] };
    }
  | undefined;

/**
 * Manual checkout from the cart page, two steps like the agent's: without a confirmation id it previews;
 * with one it places. The same service checks apply, so this path cannot skip the confirmation or the ₹2,000 re-ask.
 */
export async function checkout(_prev: CheckoutState, form: FormData): Promise<CheckoutState> {
  const user = await requireSessionUser();
  const { placeOrder, previewOrder } = await import("@/lib/commerce/service");
  const { CommerceError } = await import("@/lib/commerce/rules");
  const { PlaceOrderInput, parse } = await import("@/lib/commerce/schemas");
  const id = text(form, "confirmation_id");
  try {
    if (!id) {
      const p = await previewOrder(user);
      return { preview: { confirmation_id: p.confirmation_id, total: p.total, address: p.address, eta_minutes: p.eta_minutes, requires_ack: p.requires_ack } };
    }
    await placeOrder(user, parse(PlaceOrderInput, { confirmation_id: id, acknowledged: form.getAll("ack").map(String) }));
  } catch (e) {
    if (e instanceof CommerceError) return { error: e.message };
    throw e;
  }
  revalidatePath("/", "layout");
  redirect("/orders");
}

export async function cartClear() {
  const user = await requireSessionUser();
  const { clearCart } = await import("@/lib/commerce/service");
  await clearCart(user);
  revalidatePath("/", "layout");
}
