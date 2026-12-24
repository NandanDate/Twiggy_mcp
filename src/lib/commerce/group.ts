// Group orders. A host opens one for a restaurant and shares a link; guests join without an account,
// each with their own diet and allergens. A guest's pick is checked against that guest, here and again
// in the host's cart, preview and order (see lineReasons in service.ts). Only the host can place.
import "server-only";
import { randomBytes } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { cartItems, carts, dishes, groupCarts, groupItems, groupMembers, restaurants, users } from "@/db/schema";
import type { User } from "@/lib/auth/users";
import { allergens, diet } from "@/lib/profile";
import { blockedReasons, CommerceError } from "./rules";

const MAX_MEMBERS = 20;
const MAX_QUANTITY = 20;

export const JoinInput = z.object({ name: z.string().trim().min(1, "Enter your name.").max(40), diet, allergens });

const closed = (name: string) => new CommerceError("RESTAURANT_CLOSED", `${name} is closed.`, "Pick an open restaurant.");
const gone = () => new CommerceError("NOT_FOUND", "This group order has ended or never existed.", "Ask the host for a new link.");

/** Opens a group order at a restaurant, replacing any the host already had. Returns the share code. */
export async function startGroup(host: User, restaurantId: string) {
  const [restaurant] = await db.select().from(restaurants).where(eq(restaurants.id, restaurantId.toUpperCase())).limit(1);
  if (!restaurant) throw new CommerceError("NOT_FOUND", `No restaurant with id "${restaurantId}".`, "Pick a restaurant from the list.");
  if (!restaurant.isOpen) throw closed(restaurant.name);
  const shareCode = randomBytes(9).toString("base64url");
  await db.transaction(async (tx) => {
    await tx.delete(groupCarts).where(eq(groupCarts.hostUserId, host.id));
    // The host's own cart must be for the same restaurant: anything from elsewhere is dropped.
    const [cart] = await tx.select().from(carts).where(eq(carts.userId, host.id)).for("update");
    if (cart && cart.restaurantId !== restaurant.id) {
      await tx.delete(cartItems).where(eq(cartItems.cartId, cart.id));
      await tx.update(carts).set({ restaurantId: null }).where(eq(carts.id, cart.id));
    }
    await tx.insert(groupCarts).values({ hostUserId: host.id, restaurantId: restaurant.id, shareCode });
  });
  return shareCode;
}

export async function endGroup(host: User) {
  await db.delete(groupCarts).where(eq(groupCarts.hostUserId, host.id));
}

async function groupWhere(where: ReturnType<typeof eq>) {
  const [row] = await db
    .select({ group: groupCarts, restaurant: restaurants, host: users.name })
    .from(groupCarts)
    .innerJoin(restaurants, eq(restaurants.id, groupCarts.restaurantId))
    .innerJoin(users, eq(users.id, groupCarts.hostUserId))
    .where(where)
    .limit(1);
  return row ?? null;
}
export const groupByCode = (code: string) => groupWhere(eq(groupCarts.shareCode, code));
export const groupOfHost = (host: User) => groupWhere(eq(groupCarts.hostUserId, host.id));

/** Adds a guest. The returned id is the guest's credential. */
export async function joinGroup(code: string, input: z.infer<typeof JoinInput>) {
  const found = await groupByCode(code);
  if (!found) throw gone();
  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(groupMembers).where(eq(groupMembers.groupId, found.group.id));
  if (count >= MAX_MEMBERS) throw new CommerceError("INVALID_INPUT", `This group order is full (${MAX_MEMBERS} people).`, "Ask the host to place it and start another.");
  const [member] = await db.insert(groupMembers).values({ groupId: found.group.id, ...input }).returning();
  return member.id;
}

/** The guest behind a member id, only if they belong to this group. */
export async function memberOf(code: string, memberId: string | undefined) {
  if (!memberId || !z.uuid().safeParse(memberId).success) return null;
  const [row] = await db
    .select({ member: groupMembers })
    .from(groupMembers)
    .innerJoin(groupCarts, eq(groupCarts.id, groupMembers.groupId))
    .where(and(eq(groupMembers.id, memberId), eq(groupCarts.shareCode, code)))
    .limit(1);
  return row?.member ?? null;
}

/** The restaurant's menu as this guest may order it, with their own quantities. */
export async function groupMenu(code: string, memberId: string) {
  const [found, member] = await Promise.all([groupByCode(code), memberOf(code, memberId)]);
  if (!found || !member) throw gone();
  const [menu, mine] = await Promise.all([
    db.select().from(dishes).where(eq(dishes.restaurantId, found.restaurant.id)).orderBy(dishes.id),
    db.select().from(groupItems).where(eq(groupItems.memberId, member.id)),
  ]);
  return menu.map((d) => {
    const reasons = blockedReasons(member, d);
    return {
      id: d.id,
      name: d.name,
      price: d.price,
      veg_type: d.vegType,
      spice_level: d.spiceLevel,
      allowed: reasons.length === 0,
      blocked_reason: reasons.map((r) => r.message.replace("the profile diet is", "your diet is")).join(" "),
      quantity: mine.find((i) => i.dishId === d.id)?.quantity ?? 0,
    };
  });
}

/** Changes how many of a dish a guest wants. Refused if the dish breaks that guest's diet or allergens. */
export async function setGroupItem(code: string, memberId: string, dishId: string, change: number) {
  const [found, member] = await Promise.all([groupByCode(code), memberOf(code, memberId)]);
  if (!found || !member) throw gone();
  const [dish] = await db.select().from(dishes).where(and(eq(dishes.id, dishId), eq(dishes.restaurantId, found.restaurant.id))).limit(1);
  if (!dish) throw new CommerceError("NOT_FOUND", "That dish is not on this restaurant's menu.", "Pick a dish from the list.");
  const [current] = await db.select().from(groupItems).where(and(eq(groupItems.memberId, member.id), eq(groupItems.dishId, dish.id)));
  const target = Math.max(0, (current?.quantity ?? 0) + change);
  if (target === 0) {
    await db.delete(groupItems).where(and(eq(groupItems.memberId, member.id), eq(groupItems.dishId, dish.id)));
    return;
  }
  if (target > MAX_QUANTITY) throw new CommerceError("INVALID_INPUT", `At most ${MAX_QUANTITY} of one dish.`, "Lower the quantity.");
  if (!found.restaurant.isOpen) throw closed(found.restaurant.name);
  const reasons = blockedReasons(member, dish);
  if (reasons.length) throw new CommerceError(reasons[0].code, reasons.map((r) => r.message).join(" "), "Pick a dish that fits your diet and allergens.");
  await db
    .insert(groupItems)
    .values({ memberId: member.id, dishId: dish.id, quantity: target })
    .onConflictDoUpdate({ target: [groupItems.memberId, groupItems.dishId], set: { quantity: target } });
}

/** Who is in the group and what each guest picked. Names and picks only: no diets or allergens of other people. */
export async function groupPicks(groupId: string) {
  const [members, picks] = await Promise.all([
    db.select({ id: groupMembers.id, name: groupMembers.name }).from(groupMembers).where(eq(groupMembers.groupId, groupId)).orderBy(groupMembers.createdAt),
    db
      .select({ memberId: groupItems.memberId, name: dishes.name, price: dishes.price, quantity: groupItems.quantity })
      .from(groupItems)
      .innerJoin(groupMembers, eq(groupMembers.id, groupItems.memberId))
      .innerJoin(dishes, eq(dishes.id, groupItems.dishId))
      .where(eq(groupMembers.groupId, groupId)),
  ]);
  return members.map((m) => {
    const items = picks.filter((p) => p.memberId === m.id);
    return { id: m.id, name: m.name, items, total: items.reduce((sum, i) => sum + i.price * i.quantity, 0) };
  });
}
