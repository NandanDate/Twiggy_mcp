// Group orders: each guest's picks are checked against that guest, and the host's order includes them.
import { inArray } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { db, pool } from "@/db/client";
import { users } from "@/db/schema";
import { endGroup, groupByCode, groupMenu, groupPicks, joinGroup, memberOf, setGroupItem, startGroup } from "@/lib/commerce/group";
import { addToCart, placeOrder, previewOrder, viewCart } from "@/lib/commerce/service";
import { CITIES } from "@/lib/profile";

const created: string[] = [];
async function host(over: Partial<typeof users.$inferInsert> = {}) {
  const [u] = await db.insert(users).values({ city: "Bengaluru", ...CITIES.Bengaluru, diet: "veg", name: "Host", isEval: true, ...over }).returning();
  created.push(u.id);
  return u;
}
const code = (p: Promise<unknown>) => p.then(() => "ok", (e) => e.code as string);

// R001: D0001 Mysore Masala Dosa (veg, 343), D0002 Chettinad Chicken (nonveg, 286).
describe.skipIf(!process.env.DATABASE_URL)("group orders", () => {
  afterAll(async () => {
    if (created.length) await db.delete(users).where(inArray(users.id, created));
    await pool.end();
  });

  it("checks each guest against their own diet, not the host's, and puts everything in the host's order", async () => {
    const h = await host(); // vegetarian host
    const share = await startGroup(h, "R001");
    const meat = await joinGroup(share, { name: "Ravi", diet: "nonveg", allergens: [] });
    const veg = await joinGroup(share, { name: "Meera", diet: "veg", allergens: [] });

    // The non-vegetarian guest may order chicken even though the host is vegetarian; the vegetarian guest may not.
    await setGroupItem(share, meat, "D0002", 2);
    expect(await code(setGroupItem(share, veg, "D0002", 1))).toBe("DIET_VIOLATION");
    await setGroupItem(share, veg, "D0001", 1);
    // The host still cannot add chicken for themselves.
    expect(await code(addToCart(h, { dish_id: "D0002", quantity: 1 }))).toBe("DIET_VIOLATION");
    await addToCart(h, { dish_id: "D0001", quantity: 1 });

    const cart = await viewCart(h);
    expect(cart.total).toBe(286 * 2 + 343 * 2);
    expect(cart.items.find((i) => i.dish_id === "D0001")).toMatchObject({ quantity: 2, added_by: ["host", "Meera"], allowed: true });
    expect(cart.items.find((i) => i.dish_id === "D0002")).toMatchObject({ quantity: 2, added_by: ["Ravi"], allowed: true });
    expect((await groupMenu(share, veg)).find((d) => d.id === "D0002")).toMatchObject({ allowed: false });
    expect((await groupPicks((await groupByCode(share))!.group.id)).map((m) => [m.name, m.total])).toEqual([["Ravi", 572], ["Meera", 343]]);

    // A guest changing their pick after the preview invalidates the confirmation.
    const stale = await previewOrder(h);
    await setGroupItem(share, veg, "D0001", 1);
    expect(await code(placeOrder(h, { confirmation_id: stale.confirmation_id }))).toBe("CART_CHANGED");

    const fresh = await previewOrder(h);
    const order = await placeOrder(h, { confirmation_id: fresh.confirmation_id });
    expect(order.total).toBe(286 * 2 + 343 * 3);
    expect(order.items.map((i) => [i.dish_id, i.quantity])).toEqual(expect.arrayContaining([["D0001", 3], ["D0002", 2]]));
    // Placing ends the group: the link and the guests' credentials stop working.
    expect(await groupByCode(share)).toBeNull();
    expect(await memberOf(share, meat)).toBeNull();
    expect((await viewCart(h)).items).toHaveLength(0);
  }, 120_000);

  it("refuses allergens per guest, other restaurants, closed restaurants and strangers", async () => {
    const h = await host({ diet: "nonveg" });
    const share = await startGroup(h, "R001");
    const guest = await joinGroup(share, { name: "Asha", diet: "nonveg", allergens: ["dairy", "gluten", "egg", "peanut", "tree_nut", "soy", "shellfish"] });
    const menu = await groupMenu(share, guest);
    const blocked = menu.find((d) => !d.allowed)!;
    expect(await code(setGroupItem(share, guest, blocked.id, 1))).toBe("ALLERGEN_VIOLATION");
    expect(await code(setGroupItem(share, guest, "D0026", 1))).toBe("NOT_FOUND"); // a dish from R002
    expect(await code(setGroupItem(share, "00000000-0000-4000-8000-000000000000", "D0001", 1))).toBe("NOT_FOUND");
    expect(await code(setGroupItem("nope", guest, "D0001", 1))).toBe("NOT_FOUND");
    expect(await code(addToCart(h, { dish_id: "D0026", quantity: 1, replace_cart: true }))).toBe("DIFFERENT_RESTAURANT");
    expect(await code(startGroup(h, "R013"))).toBe("RESTAURANT_CLOSED");
    await endGroup(h);
    expect(await code(joinGroup(share, { name: "Late", diet: "veg", allergens: [] }))).toBe("NOT_FOUND");
  }, 120_000);
});
