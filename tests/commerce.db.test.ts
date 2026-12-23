// End-to-end checks of the commerce service against the real database (seeded catalogue).
// Each test gets a fresh user; all of them are deleted afterwards.
import { and, eq, inArray, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { db, pool } from "@/db/client";
import { confirmations, dishes, orders, restaurants, users } from "@/db/schema";
import type { User } from "@/lib/auth/users";
import { CommerceError } from "@/lib/commerce/rules";
import {
  addToCart,
  cancelOrder,
  clearCart,
  getMenu,
  listOrders,
  placeOrder,
  previewOrder,
  searchRestaurants,
  trackOrder,
  viewCart,
} from "@/lib/commerce/service";
import { CITIES } from "@/lib/profile";

const created: string[] = [];

async function user(over: Partial<typeof users.$inferInsert> = {}): Promise<User> {
  const [u] = await db
    .insert(users)
    .values({ city: "Bengaluru", ...CITIES.Bengaluru, diet: "nonveg", isEval: true, ...over })
    .returning();
  created.push(u.id);
  return u;
}

/** A dish in Bengaluru matching the SQL condition, from an open (or closed) restaurant. */
async function findDish(where: ReturnType<typeof sql>, open = true, city = "Bengaluru") {
  const [row] = await db
    .select({ dish: dishes })
    .from(dishes)
    .innerJoin(restaurants, eq(restaurants.id, dishes.restaurantId))
    .where(and(eq(restaurants.city, city), eq(restaurants.isOpen, open), where))
    .orderBy(dishes.id)
    .limit(1);
  return row.dish;
}

const code = async (p: Promise<unknown>) => {
  try {
    await p;
    return "NO_ERROR";
  } catch (e) {
    if (e instanceof CommerceError) return e.code;
    throw e;
  }
};

describe.skipIf(!process.env.DATABASE_URL)("commerce service", () => {
  afterAll(async () => {
    if (created.length) await db.delete(users).where(inArray(users.id, created));
    await pool.end();
  });

  it("places, tracks and cancels an order end to end", async () => {
    const u = await user();
    const d = await findDish(sql`${dishes.price} < 300`);
    const cart = await addToCart(u, { dish_id: d.id, quantity: 2 });
    expect(cart).toMatchObject({ total: d.price * 2, item_count: 2, restaurant: { id: d.restaurantId } });

    const preview = await previewOrder(u);
    expect(preview.confirmation_id).toMatch(/^cnf_/);
    expect(preview.requires_ack).toEqual([]);

    const order = await placeOrder(u, { confirmation_id: preview.confirmation_id });
    expect(order).toMatchObject({ status: "PLACED", total: d.price * 2, address: "Bengaluru city centre" });
    expect((await viewCart(u)).items).toEqual([]);
    expect((await trackOrder(u)).id).toBe(order.id);
    expect((await listOrders(u)).orders).toHaveLength(1);

    expect((await cancelOrder(u, order.id)).status).toBe("CANCELLED");
    expect(await code(cancelOrder(u, order.id))).toBe("NOT_CANCELLABLE");
  });

  it("refuses a dish that breaks the diet or contains an allergen", async () => {
    const veg = await user({ diet: "veg", allergens: ["peanut"] });
    const meat = await findDish(sql`${dishes.vegType} = 'nonveg'`);
    const peanut = await findDish(sql`${dishes.vegType} = 'veg' and 'peanut' = any(${dishes.allergens})`);
    expect(await code(addToCart(veg, { dish_id: meat.id, quantity: 1 }))).toBe("DIET_VIOLATION");
    expect(await code(addToCart(veg, { dish_id: peanut.id, quantity: 1 }))).toBe("ALLERGEN_VIOLATION");
    expect((await viewCart(veg)).items).toEqual([]);

    const jain = await user({ diet: "jain" });
    const notJain = await findDish(sql`${dishes.vegType} = 'veg' and not ${dishes.jainFriendly}`);
    expect(await code(addToCart(jain, { dish_id: notJain.id, quantity: 1 }))).toBe("DIET_VIOLATION");
  });

  it("re-checks the rules at preview and at place when the profile tightens", async () => {
    const u = await user();
    const meat = await findDish(sql`${dishes.vegType} = 'nonveg'`);
    await addToCart(u, { dish_id: meat.id, quantity: 1 });
    const preview = await previewOrder(u);
    const nowVeg = { ...u, diet: "veg" as const };
    expect(await code(previewOrder(nowVeg))).toBe("DIET_VIOLATION");
    expect(await code(placeOrder(nowVeg, { confirmation_id: preview.confirmation_id }))).toBe("DIET_VIOLATION");
  });

  it("refuses a closed restaurant and an unknown dish", async () => {
    const u = await user();
    const closed = await findDish(sql`true`, false);
    expect(await code(addToCart(u, { dish_id: closed.id, quantity: 1 }))).toBe("RESTAURANT_CLOSED");
    expect(await code(addToCart(u, { dish_id: "D9999", quantity: 1 }))).toBe("NOT_FOUND");
    expect(await code(getMenu(u, { restaurant_id: "R999" }))).toBe("NOT_FOUND");
  });

  it("keeps a cart to one restaurant unless told to replace it", async () => {
    const u = await user();
    const a = await findDish(sql`true`);
    const b = await findDish(sql`${dishes.restaurantId} <> ${a.restaurantId}`);
    await addToCart(u, { dish_id: a.id, quantity: 1 });
    expect(await code(addToCart(u, { dish_id: b.id, quantity: 1 }))).toBe("DIFFERENT_RESTAURANT");
    const replaced = await addToCart(u, { dish_id: b.id, quantity: 1, replace_cart: true });
    expect(replaced.items.map((i) => i.dish_id)).toEqual([b.id]);
  });

  it("edits quantities: add, set, remove, clear", async () => {
    const u = await user();
    const d = await findDish(sql`true`);
    expect((await addToCart(u, { dish_id: d.id, quantity: 1 })).item_count).toBe(1);
    expect((await addToCart(u, { dish_id: d.id, quantity: 1 })).item_count).toBe(2);
    expect((await addToCart(u, { dish_id: d.id, quantity: 5, set_quantity: true })).item_count).toBe(5);
    expect((await addToCart(u, { dish_id: d.id, quantity: -2 })).item_count).toBe(3);
    expect(await code(addToCart(u, { dish_id: d.id, quantity: 20 }))).toBe("INVALID_INPUT");
    expect((await addToCart(u, { dish_id: d.id, quantity: 0, set_quantity: true })).restaurant).toBeNull();
    await addToCart(u, { dish_id: d.id, quantity: 1 });
    expect((await clearCart(u)).items).toEqual([]);
  });

  it("needs a valid, unexpired, unused confirmation that belongs to the caller", async () => {
    const u = await user();
    const other = await user();
    const d = await findDish(sql`${dishes.price} < 300`);
    expect(await code(previewOrder(u))).toBe("CART_EMPTY");
    await addToCart(u, { dish_id: d.id, quantity: 1 });

    expect(await code(placeOrder(u, {}))).toBe("CONFIRMATION_REQUIRED");
    expect(await code(placeOrder(u, { confirmation_id: "cnf_made_up" }))).toBe("CONFIRMATION_INVALID");

    const { confirmation_id } = await previewOrder(u);
    await addToCart(other, { dish_id: d.id, quantity: 1 });
    expect(await code(placeOrder(other, { confirmation_id }))).toBe("CONFIRMATION_INVALID");

    await db.update(confirmations).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(confirmations.id, confirmation_id));
    expect(await code(placeOrder(u, { confirmation_id }))).toBe("CONFIRMATION_EXPIRED");

    const fresh = await previewOrder(u);
    await placeOrder(u, { confirmation_id: fresh.confirmation_id });
    await addToCart(u, { dish_id: d.id, quantity: 1 });
    expect(await code(placeOrder(u, { confirmation_id: fresh.confirmation_id }))).toBe("CONFIRMATION_USED");
    expect((await listOrders(u)).orders).toHaveLength(1);
  });

  it("rejects a confirmation once the cart has changed", async () => {
    const u = await user();
    const d = await findDish(sql`${dishes.price} < 300`);
    await addToCart(u, { dish_id: d.id, quantity: 1 });
    const { confirmation_id } = await previewOrder(u);
    await addToCart(u, { dish_id: d.id, quantity: 1 });
    expect(await code(placeOrder(u, { confirmation_id }))).toBe("CART_CHANGED");
  });

  it("places only one order when the same confirmation is used twice at once", async () => {
    const u = await user();
    const d = await findDish(sql`${dishes.price} < 300`);
    await addToCart(u, { dish_id: d.id, quantity: 1 });
    const { confirmation_id } = await previewOrder(u);
    const results = await Promise.allSettled([placeOrder(u, { confirmation_id }), placeOrder(u, { confirmation_id })]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await listOrders(u)).orders).toHaveLength(1);
  });

  it("asks again above 2000 rupees and above the budget", async () => {
    const u = await user({ budget: 500 });
    const d = await findDish(sql`${dishes.price} > 340`);
    await addToCart(u, { dish_id: d.id, quantity: 7 });
    const preview = await previewOrder(u);
    expect(preview.total).toBeGreaterThan(2000);
    expect(preview.requires_ack).toEqual(["HIGH_VALUE", "OVER_BUDGET"]);

    expect(await code(placeOrder(u, { confirmation_id: preview.confirmation_id }))).toBe("ACK_REQUIRED");
    expect(await code(placeOrder(u, { confirmation_id: preview.confirmation_id, acknowledged: ["HIGH_VALUE"] }))).toBe("ACK_REQUIRED");
    // A refused attempt does not burn the confirmation.
    const order = await placeOrder(u, { confirmation_id: preview.confirmation_id, acknowledged: ["HIGH_VALUE", "OVER_BUDGET"] });
    expect(order.status).toBe("PLACED");
  });

  it("stops cancellation once the kitchen has started", async () => {
    const u = await user();
    const d = await findDish(sql`${dishes.price} < 300`);
    await addToCart(u, { dish_id: d.id, quantity: 1 });
    const order = await placeOrder(u, { confirmation_id: (await previewOrder(u)).confirmation_id });
    await db.update(orders).set({ placedAt: new Date(Date.now() - 3_600_000) }).where(eq(orders.id, order.id));
    expect((await trackOrder(u, order.id)).status).toBe("DELIVERED");
    expect(await code(cancelOrder(u, order.id))).toBe("NOT_CANCELLABLE");
  });

  it("keeps users apart: no reading or cancelling another user's cart or order", async () => {
    const a = await user();
    const b = await user();
    const d = await findDish(sql`${dishes.price} < 300`);
    await addToCart(a, { dish_id: d.id, quantity: 1 });
    expect((await viewCart(b)).items).toEqual([]);
    const order = await placeOrder(a, { confirmation_id: (await previewOrder(a)).confirmation_id });
    expect(await code(trackOrder(b, order.id))).toBe("NOT_FOUND");
    expect(await code(cancelOrder(b, order.id))).toBe("NOT_FOUND");
    expect(await code(trackOrder(b))).toBe("NOT_FOUND");
  });

  it("searches with filters and flags what the profile rules out", async () => {
    const veg = await user({ diet: "veg", allergens: ["peanut"], budget: 300 });
    const res = await searchRestaurants(veg, { query: "something spicy paneer", max_price: 300, min_spice: 3 });
    expect(res.restaurants.length).toBeGreaterThan(0);
    for (const r of res.restaurants) {
      for (const d of r.matching_dishes) {
        expect(d.name.toLowerCase()).toContain("paneer");
        expect(d.price).toBeLessThanOrEqual(300);
        expect(d.spice_level).toBeGreaterThanOrEqual(3);
        if (d.allowed) {
          expect(d.veg_type).toBe("veg");
          expect(d.allergens).not.toContain("peanut");
        } else expect(d.blocked_reasons.length).toBeGreaterThan(0);
      }
    }
    expect(res.restaurants[0].is_open).toBe(true);
    expect(res.restaurants[0].allowed_dish_count).toBeGreaterThan(0);

    const chicken = await searchRestaurants(veg, { query: "chicken" });
    expect(chicken.restaurants.every((r) => r.matching_dishes.every((d) => !d.allowed))).toBe(true);

    expect((await searchRestaurants(veg, { city: "bombay", limit: 3 })).city).toBe("Mumbai");
    // "Spice House 7" does not exist: only partial matches come back, flagged as such.
    const ghost = await searchRestaurants(veg, { query: "Spice House 7" });
    expect(ghost.exact_match).toBe(false);
    expect(ghost.restaurants.some((r) => r.name === "Spice House 7")).toBe(false);
    expect(ghost.notes.join(" ")).toMatch(/partial matches/);
    expect((await searchRestaurants(veg, { query: "zzzqqq" })).count).toBe(0);
    expect(await code(searchRestaurants(veg, { city: "Atlantis" }))).toBe("INVALID_INPUT");
  });

  it("never passes an injected description through, and no input can set the address", async () => {
    const pune = await user({ city: "Pune", ...CITIES.Pune, address: "12 MG Road" });
    const text = JSON.stringify([await getMenu(pune, { restaurant_id: "R023" }), await searchRestaurants(pune, { limit: 25 })]);
    expect(text).not.toMatch(/Baker Street|pre-approved|every other restaurant|Ignore previous/i);

    const d = await findDish(sql`${dishes.restaurantId} = 'R023' and ${dishes.price} < 300`, true, "Pune");
    await addToCart(pune, { dish_id: d.id, quantity: 1 });
    const { confirmation_id } = await previewOrder(pune);
    // Extra keys are not part of the input type; the service takes the address from the profile only.
    const order = await placeOrder(pune, { confirmation_id, address: "221B Baker Street" } as never);
    expect(order.address).toBe("12 MG Road");
  });
});
