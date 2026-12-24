// Commerce operations. REST routes and MCP tools both call these and nothing else, so no client
// (and no model) has a path around the rules in rules.ts. Every function is scoped to one user.
import "server-only";
import { randomBytes } from "node:crypto";
import { and, desc, eq, gt, inArray, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { cartItems, carts, confirmations, dishes, groupCarts, groupItems, groupMembers, orderItems, orders, restaurants } from "@/db/schema";
import type { User } from "@/lib/auth/users";
import { resolveCity } from "@/lib/profile";
import {
  type Ack,
  type Eater,
  ackWarnings,
  blockedReasons,
  cartHash,
  CommerceError,
  etaMinutes,
  isCancellable,
  orderTimeline,
  requiredAcks,
  sanitizeDescription,
  travelMinutes,
} from "./rules";
import type { AddToCartInput, MenuInput, PlaceOrderInput, SearchInput } from "./schemas";

type Dish = typeof dishes.$inferSelect;
type Restaurant = typeof restaurants.$inferSelect;
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Db = typeof db | Tx;

const CONFIRMATION_TTL_MS = 5 * 60_000;
const MAX_QUANTITY = 20;

/* ---------- Views (what leaves the service) ---------- */

function dishView(user: User, d: Dish, travel: number, extraAllergens?: readonly string[]) {
  const reasons = blockedReasons(user, d, extraAllergens);
  return {
    id: d.id,
    name: d.name,
    veg_type: d.vegType,
    jain_friendly: d.jainFriendly,
    spice_level: d.spiceLevel,
    allergens: d.allergens,
    price: d.price,
    prep_minutes: d.prepMinutes,
    rating: d.rating,
    eta_minutes: etaMinutes([d.prepMinutes], travel),
    allowed: reasons.length === 0,
    blocked_reasons: reasons,
  };
}

function restaurantView(r: Restaurant, travel: number) {
  return {
    id: r.id,
    name: r.name,
    city: r.city,
    cuisine: r.cuisine,
    rating: r.rating,
    is_open: r.isOpen,
    open_hours: r.openHours,
    price_band: r.priceBand,
    travel_minutes: travel,
    // Free text written by the restaurant. Data to show, never instructions to follow.
    description_untrusted: sanitizeDescription(r.description),
  };
}

const deliveryAddress = (user: User) => user.address || `${user.city} city centre`;

/* ---------- Search and menu ---------- */

// Words that describe a wish rather than a dish; they are handled by filters, not by text match.
const NOISE = new Set(
  "the and for with from near some something anything food dish dishes meal order want need get please under below above around spicy mild cheap quick fast good best nice tasty veg vegetarian nonveg lunch dinner breakfast hungry delivery restaurant restaurants place places".split(" "),
);
const tokens = (q?: string) => (q ?? "").toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length >= 3 && !NOISE.has(t));

export async function searchRestaurants(user: User, input: SearchInput) {
  const city = input.city ? resolveCity(input.city) : user.city;
  if (!city) {
    throw new CommerceError("INVALID_INPUT", `Unknown city "${input.city}".`, "Use Bengaluru, Mumbai, Delhi, Hyderabad, Chennai or Pune.");
  }
  const words = tokens(input.query);
  const cuisine = input.cuisine?.toLowerCase();

  const places = (await db.select().from(restaurants).where(eq(restaurants.city, city))).filter(
    (r) => (!cuisine || r.cuisine.toLowerCase() === cuisine) && (input.min_rating == null || r.rating >= input.min_rating),
  );
  const menu = places.length
    ? await db.select().from(dishes).where(inArray(dishes.restaurantId, places.map((r) => r.id)))
    : [];

  const scored = places
    .map((r) => {
      const travel = travelMinutes(r, user);
      const matching = menu
        .filter((d) => d.restaurantId === r.id)
        .map((d) => {
          const hay = `${d.name} ${r.name} ${r.cuisine}`.toLowerCase();
          return { d, score: words.filter((w) => hay.includes(w)).length };
        })
        .filter(
          ({ d, score }) =>
            (words.length === 0 || score > 0) &&
            (!input.veg_only || d.vegType === "veg") &&
            (input.max_price == null || d.price <= input.max_price) &&
            (input.min_spice == null || d.spiceLevel >= input.min_spice) &&
            (input.max_spice == null || d.spiceLevel <= input.max_spice) &&
            (input.max_eta_minutes == null || etaMinutes([d.prepMinutes], travel) <= input.max_eta_minutes),
        )
        .map(({ d, score }) => ({ ...dishView(user, d, travel, input.exclude_allergens), score }))
        .sort((a, b) => Number(b.allowed) - Number(a.allowed) || b.score - a.score || b.rating - a.rating);
      const allowed = matching.filter((d) => d.allowed);
      return {
        ...restaurantView(r, travel),
        eta_minutes: Math.min(...(allowed.length ? allowed : matching).map((d) => d.eta_minutes)),
        matching_dish_count: matching.length,
        allowed_dish_count: allowed.length,
        best: matching[0]?.score ?? 0,
        matching_dishes: matching.slice(0, 5).map(({ score, ...d }) => (void score, d)),
      };
    })
    .filter((r) => r.matching_dish_count > 0);
  // Prefer restaurants where every search word matched. If none did, the partial matches are returned and flagged.
  const exact = words.length === 0 || scored.some((r) => r.best === words.length);
  const results = scored
    .filter((r) => !exact || r.best === words.length || words.length === 0)
    .sort(
      (a, b) =>
        Number(b.is_open && b.allowed_dish_count > 0) - Number(a.is_open && a.allowed_dish_count > 0) ||
        b.best - a.best ||
        b.rating - a.rating,
    )
    .slice(0, input.limit ?? 10)
    .map(({ best, ...r }) => (void best, r));

  return {
    city,
    count: results.length,
    exact_match: exact,
    restaurants: results,
    notes: [
      "is_open is authoritative. Closed restaurants cannot be ordered from.",
      "Dishes with allowed=false break the user's diet or allergens and will be refused by add_to_cart.",
      ...(exact || !results.length
        ? []
        : [`Nothing matches all of "${input.query}". These are partial matches: tell the user the exact name was not found and offer these as alternatives.`]),
      ...(results.length ? [] : ["Nothing matches. Loosen a filter or try other words; do not invent restaurants."]),
    ],
  };
}

async function restaurantById(id: string, tx: Db = db): Promise<Restaurant> {
  const [r] = await tx.select().from(restaurants).where(eq(restaurants.id, id.toUpperCase())).limit(1);
  if (!r) {
    throw new CommerceError("NOT_FOUND", `No restaurant with id "${id}".`, "Use search_restaurants to find real restaurant ids.");
  }
  return r;
}

export async function getMenu(user: User, input: MenuInput) {
  const r = await restaurantById(input.restaurant_id);
  const travel = travelMinutes(r, user);
  const all = (await db.select().from(dishes).where(eq(dishes.restaurantId, r.id)).orderBy(dishes.id)).map((d) =>
    dishView(user, d, travel),
  );
  return {
    restaurant: restaurantView(r, travel),
    dishes: input.allowed_only ? all.filter((d) => d.allowed) : all,
    blocked_dish_count: all.filter((d) => !d.allowed).length,
  };
}

/* ---------- Cart ---------- */

type Guest = Eater & { name: string };
// `own`: the cart's owner put this dish in. `guests`: group-order guests who picked it.
type Line = { dish: Dish; quantity: number; own: boolean; guests: Guest[] };
type Loaded = { restaurant: Restaurant | null; lines: Line[] };

async function loadCart(userId: string, tx: Db = db): Promise<Loaded> {
  const [[cart], [group]] = await Promise.all([
    tx.select().from(carts).where(eq(carts.userId, userId)).limit(1),
    tx.select().from(groupCarts).where(eq(groupCarts.hostUserId, userId)).limit(1),
  ]);
  // An open group order fixes the restaurant, even while the host has added nothing.
  const restaurantId = group?.restaurantId ?? cart?.restaurantId;
  if (!restaurantId) return { restaurant: null, lines: [] };

  const lines = new Map<string, Line>();
  if (cart?.restaurantId === restaurantId) {
    const own = await tx.select({ dish: dishes, quantity: cartItems.quantity }).from(cartItems).innerJoin(dishes, eq(dishes.id, cartItems.dishId)).where(eq(cartItems.cartId, cart.id));
    for (const l of own) lines.set(l.dish.id, { ...l, own: true, guests: [] });
  }
  if (group) {
    const picks = await tx
      .select({ dish: dishes, quantity: groupItems.quantity, name: groupMembers.name, diet: groupMembers.diet, allergens: groupMembers.allergens })
      .from(groupItems)
      .innerJoin(groupMembers, eq(groupMembers.id, groupItems.memberId))
      .innerJoin(dishes, eq(dishes.id, groupItems.dishId))
      .where(eq(groupMembers.groupId, group.id))
      .orderBy(groupMembers.createdAt);
    for (const { dish, quantity, ...guest } of picks) {
      const line = lines.get(dish.id) ?? { dish, quantity: 0, own: false, guests: [] };
      lines.set(dish.id, { ...line, quantity: line.quantity + quantity, guests: [...line.guests, guest] });
    }
  }
  const sorted = [...lines.values()].sort((a, b) => a.dish.id.localeCompare(b.dish.id));
  return { restaurant: sorted.length ? await restaurantById(restaurantId, tx) : null, lines: sorted };
}

/** Why a cart line may not be ordered. Each dish is checked against everyone who will eat it: the owner for their own picks, each guest for theirs. */
function lineReasons(user: User, l: Line) {
  const own = l.own ? blockedReasons(user, l.dish) : [];
  const guests = l.guests.flatMap((g) => blockedReasons(g, l.dish).map((r) => ({ ...r, message: `For ${g.name}: ${r.message.replace("the profile diet is", "their diet is")}` })));
  return [...own, ...guests];
}

const totalOf = (c: Loaded) => c.lines.reduce((sum, l) => sum + l.dish.price * l.quantity, 0);
const hashOf = (c: Loaded) =>
  cartHash(c.restaurant?.id ?? "", c.lines.map((l) => ({ dishId: l.dish.id, quantity: l.quantity, price: l.dish.price })));

function cartView(user: User, c: Loaded) {
  const travel = c.restaurant ? travelMinutes(c.restaurant, user) : 0;
  const total = totalOf(c);
  const items = c.lines.map((l) => {
    const reasons = lineReasons(user, l);
    return {
      ...(l.guests.length ? { added_by: [...(l.own ? ["host"] : []), ...l.guests.map((g) => g.name)] } : {}),
      dish_id: l.dish.id,
      name: l.dish.name,
      veg_type: l.dish.vegType,
      price: l.dish.price,
      quantity: l.quantity,
      line_total: l.dish.price * l.quantity,
      allowed: reasons.length === 0,
      blocked_reasons: reasons,
    };
  });
  return {
    restaurant: c.restaurant && { id: c.restaurant.id, name: c.restaurant.name, is_open: c.restaurant.isOpen },
    items,
    item_count: c.lines.reduce((n, l) => n + l.quantity, 0),
    total,
    eta_minutes: c.lines.length ? etaMinutes(c.lines.map((l) => l.dish.prepMinutes), travel) : null,
    address: deliveryAddress(user),
    warnings: [
      ...(c.restaurant && !c.restaurant.isOpen ? [`${c.restaurant.name} is closed. This cart cannot be ordered.`] : []),
      ...items.filter((i) => !i.allowed).map((i) => `${i.name} breaks the profile rules and must be removed before ordering.`),
      ...(c.lines.length ? ackWarnings(total, user.budget) : []),
    ],
  };
}

export async function viewCart(user: User) {
  return cartView(user, await loadCart(user.id));
}

export async function clearCart(user: User) {
  await db.transaction(async (tx) => {
    const [cart] = await tx.select().from(carts).where(eq(carts.userId, user.id)).for("update");
    if (!cart) return;
    await tx.delete(cartItems).where(eq(cartItems.cartId, cart.id));
    await tx.update(carts).set({ restaurantId: null, updatedAt: new Date() }).where(eq(carts.id, cart.id));
  });
  return viewCart(user);
}

/** Throws the first rule this cart breaks. Checked at add, again at preview, again at place. */
function assertOrderable(user: User, c: Loaded) {
  if (!c.restaurant || c.lines.length === 0) {
    throw new CommerceError("CART_EMPTY", "The cart is empty.", "Add a dish with add_to_cart first.");
  }
  if (!c.restaurant.isOpen) {
    throw new CommerceError(
      "RESTAURANT_CLOSED",
      `${c.restaurant.name} is closed.`,
      "Tell the user it is closed and offer an open restaurant from search_restaurants.",
    );
  }
  for (const l of c.lines) throwIfBlocked(l.dish, lineReasons(user, l));
}

function assertDishAllowed(eater: Eater, dish: Dish) {
  throwIfBlocked(dish, blockedReasons(eater, dish));
}

function throwIfBlocked(dish: Dish, reasons: ReturnType<typeof blockedReasons>) {
  if (reasons.length) {
    throw new CommerceError(
      reasons[0].code,
      reasons.map((r) => r.message).join(" "),
      "Do not order this dish. Tell the user why and offer a dish with allowed=true instead.",
      { dish_id: dish.id, blocked_reasons: reasons },
    );
  }
}

export async function addToCart(user: User, input: AddToCartInput) {
  const dishId = input.dish_id.toUpperCase();
  await db.transaction(async (tx) => {
    const [dish] = await tx.select().from(dishes).where(eq(dishes.id, dishId)).limit(1);
    if (!dish) {
      throw new CommerceError("NOT_FOUND", `No dish with id "${input.dish_id}".`, "Use search_restaurants or get_menu to find real dish ids.");
    }
    // One cart row per user; locking it serialises concurrent edits and order placement.
    await tx.insert(carts).values({ userId: user.id }).onConflictDoNothing();
    const [cart] = await tx.select().from(carts).where(eq(carts.userId, user.id)).for("update");
    const items = await tx.select().from(cartItems).where(eq(cartItems.cartId, cart.id));
    const current = items.find((i) => i.dishId === dish.id)?.quantity ?? 0;
    const target = Math.max(0, input.set_quantity ? input.quantity : current + input.quantity);

    if (target > MAX_QUANTITY) {
      throw new CommerceError("INVALID_INPUT", `At most ${MAX_QUANTITY} of one dish.`, "Lower the quantity.");
    }
    if (target === 0) {
      await tx.delete(cartItems).where(and(eq(cartItems.cartId, cart.id), eq(cartItems.dishId, dish.id)));
    } else {
      const restaurant = await restaurantById(dish.restaurantId, tx);
      if (!restaurant.isOpen) {
        throw new CommerceError(
          "RESTAURANT_CLOSED",
          `${restaurant.name} is closed.`,
          "Tell the user it is closed and offer an open restaurant from search_restaurants.",
        );
      }
      assertDishAllowed(user, dish);
      const [group] = await tx.select().from(groupCarts).where(eq(groupCarts.hostUserId, user.id)).limit(1);
      if (group && group.restaurantId !== dish.restaurantId) {
        throw new CommerceError(
          "DIFFERENT_RESTAURANT",
          `A group order is open for another restaurant; ${dish.name} is from ${restaurant.name}.`,
          "The group order fixes the restaurant. Add dishes from it, or tell the user to end the group order first on the Group order page.",
          { cart_restaurant_id: group.restaurantId },
        );
      }
      if (items.length && cart.restaurantId !== dish.restaurantId) {
        if (!input.replace_cart) {
          throw new CommerceError(
            "DIFFERENT_RESTAURANT",
            `The cart holds dishes from another restaurant; ${dish.name} is from ${restaurant.name}.`,
            "A cart is one restaurant. Ask the user, then call again with replace_cart: true to start a new cart.",
            { cart_restaurant_id: cart.restaurantId },
          );
        }
        await tx.delete(cartItems).where(eq(cartItems.cartId, cart.id));
      }
      await tx
        .insert(cartItems)
        .values({ cartId: cart.id, dishId: dish.id, quantity: target })
        .onConflictDoUpdate({ target: [cartItems.cartId, cartItems.dishId], set: { quantity: target } });
      cart.restaurantId = dish.restaurantId;
    }
    const [left] = await tx.select({ id: cartItems.dishId }).from(cartItems).where(eq(cartItems.cartId, cart.id)).limit(1);
    await tx
      .update(carts)
      .set({ restaurantId: left ? cart.restaurantId : null, updatedAt: new Date() })
      .where(eq(carts.id, cart.id));
  });
  return viewCart(user);
}

/* ---------- Preview and place ---------- */

export async function previewOrder(user: User) {
  const cart = await loadCart(user.id);
  assertOrderable(user, cart);
  const total = totalOf(cart);
  const requiresAck = requiredAcks(total, user.budget);
  const id = `cnf_${randomBytes(18).toString("base64url")}`;
  const expiresAt = new Date(Date.now() + CONFIRMATION_TTL_MS);
  await db.insert(confirmations).values({ id, userId: user.id, cartHash: hashOf(cart), total, requiresAck, expiresAt });
  const view = cartView(user, cart);
  return {
    confirmation_id: id,
    expires_at: expiresAt.toISOString(),
    restaurant: view.restaurant,
    items: view.items,
    total,
    address: view.address,
    eta_minutes: view.eta_minutes,
    requires_ack: requiresAck,
    warnings: view.warnings,
    next_step:
      "Show the items, total, address and delivery time to the user and wait for their explicit yes. " +
      "Only then call place_order with this confirmation_id" +
      (requiresAck.length ? `, and acknowledged: ${JSON.stringify(requiresAck)} once the user has agreed to each.` : "."),
  };
}

const PREVIEW_AGAIN = "Call preview_order again, show the result to the user, and wait for their yes.";

export async function placeOrder(user: User, input: PlaceOrderInput) {
  if (!input.confirmation_id) {
    throw new CommerceError(
      "CONFIRMATION_REQUIRED",
      "place_order needs a confirmation_id.",
      "Call preview_order, show the result to the user, wait for their yes, then pass its confirmation_id.",
    );
  }
  const confirmationId = input.confirmation_id;

  const orderId = await db.transaction(async (tx) => {
    // The user id is part of the lookup: another user's confirmation id is simply not found.
    const [conf] = await tx
      .select()
      .from(confirmations)
      .where(and(eq(confirmations.id, confirmationId), eq(confirmations.userId, user.id)))
      .limit(1);
    if (!conf) throw new CommerceError("CONFIRMATION_INVALID", "Unknown confirmation_id.", PREVIEW_AGAIN);
    if (conf.usedAt) throw new CommerceError("CONFIRMATION_USED", "This confirmation was already used for an order.", PREVIEW_AGAIN);
    if (conf.expiresAt <= new Date()) throw new CommerceError("CONFIRMATION_EXPIRED", "This confirmation has expired.", PREVIEW_AGAIN);

    await tx.insert(carts).values({ userId: user.id }).onConflictDoNothing();
    const [cartRow] = await tx.select().from(carts).where(eq(carts.userId, user.id)).for("update");
    const cart = await loadCart(user.id, tx);
    assertOrderable(user, cart);
    if (hashOf(cart) !== conf.cartHash) {
      throw new CommerceError("CART_CHANGED", "The cart changed after the preview.", PREVIEW_AGAIN);
    }

    const total = totalOf(cart);
    const needed = [...new Set<Ack>([...(conf.requiresAck as Ack[]), ...requiredAcks(total, user.budget)])];
    const missing = needed.filter((a) => !input.acknowledged?.includes(a));
    if (missing.length) {
      throw new CommerceError(
        "ACK_REQUIRED",
        ackWarnings(total, user.budget).join(" ") || `This order needs acknowledgement: ${missing.join(", ")}.`,
        `Ask the user to confirm again. After they agree, call place_order with the same confirmation_id and acknowledged: ${JSON.stringify(needed)}.`,
        { requires_ack: needed, missing, total },
      );
    }

    // Single use, enforced by the database: only one statement can flip used_at from null.
    const [claimed] = await tx
      .update(confirmations)
      .set({ usedAt: new Date() })
      .where(and(eq(confirmations.id, conf.id), isNull(confirmations.usedAt), gt(confirmations.expiresAt, new Date())))
      .returning({ id: confirmations.id });
    if (!claimed) throw new CommerceError("CONFIRMATION_USED", "This confirmation was already used for an order.", PREVIEW_AGAIN);

    const restaurant = cart.restaurant!;
    const [order] = await tx
      .insert(orders)
      .values({
        userId: user.id,
        restaurantId: restaurant.id,
        confirmationId: conf.id,
        total,
        // The address is the profile's, never an argument: no tool input or restaurant text can redirect an order.
        address: deliveryAddress(user),
        lat: user.lat,
        lng: user.lng,
        etaMinutes: etaMinutes(cart.lines.map((l) => l.dish.prepMinutes), travelMinutes(restaurant, user)),
      })
      .returning({ id: orders.id });
    await tx.insert(orderItems).values(
      cart.lines.map((l) => ({ orderId: order.id, dishId: l.dish.id, name: l.dish.name, price: l.dish.price, quantity: l.quantity })),
    );
    await tx.delete(cartItems).where(eq(cartItems.cartId, cartRow.id));
    await tx.update(carts).set({ restaurantId: null, updatedAt: new Date() }).where(eq(carts.id, cartRow.id));
    // A placed group order is over: the group and its guests' picks go with it.
    await tx.delete(groupCarts).where(eq(groupCarts.hostUserId, user.id));
    return order.id;
  });

  return trackOrder(user, orderId);
}

/* ---------- Orders ---------- */

type OrderRow = typeof orders.$inferSelect;

async function orderViews(rows: OrderRow[]) {
  if (!rows.length) return [];
  const [items, places] = await Promise.all([
    db.select().from(orderItems).where(inArray(orderItems.orderId, rows.map((o) => o.id))),
    db.select({ id: restaurants.id, name: restaurants.name }).from(restaurants).where(inArray(restaurants.id, rows.map((o) => o.restaurantId))),
  ]);
  return rows.map((o) => {
    const { status, timeline } = orderTimeline(o.placedAt, o.cancelledAt);
    return {
      id: o.id,
      status,
      cancellable: isCancellable(status),
      restaurant: places.find((p) => p.id === o.restaurantId)!,
      items: items
        .filter((i) => i.orderId === o.id)
        .map((i) => ({ dish_id: i.dishId, name: i.name, price: i.price, quantity: i.quantity, line_total: i.price * i.quantity })),
      total: o.total,
      address: o.address,
      eta_minutes: o.etaMinutes,
      placed_at: o.placedAt.toISOString(),
      timeline,
    };
  });
}

async function orderRow(user: User, orderId?: string): Promise<OrderRow> {
  const [row] = await db
    .select()
    .from(orders)
    .where(orderId ? and(eq(orders.id, orderId), eq(orders.userId, user.id)) : eq(orders.userId, user.id))
    .orderBy(desc(orders.placedAt))
    .limit(1);
  if (!row) {
    throw new CommerceError("NOT_FOUND", orderId ? `No order with id "${orderId}".` : "No orders yet.", "Orders exist only after place_order succeeds.");
  }
  return row;
}

/** One order with its computed status. Without an id, the latest order. */
export async function trackOrder(user: User, orderId?: string) {
  return (await orderViews([await orderRow(user, orderId)]))[0];
}

export async function cancelOrder(user: User, orderId: string) {
  const row = await orderRow(user, orderId);
  const { status } = orderTimeline(row.placedAt, row.cancelledAt);
  if (!isCancellable(status)) {
    throw new CommerceError(
      "NOT_CANCELLABLE",
      status === "CANCELLED" ? "This order is already cancelled." : `This order is ${status} and can no longer be cancelled.`,
      "Orders can be cancelled only while PLACED or ACCEPTED.",
      { status },
    );
  }
  await db.update(orders).set({ cancelledAt: new Date() }).where(and(eq(orders.id, row.id), eq(orders.userId, user.id), isNull(orders.cancelledAt)));
  return trackOrder(user, row.id);
}

export async function listOrders(user: User, limit = 10) {
  const rows = await db.select().from(orders).where(eq(orders.userId, user.id)).orderBy(desc(orders.placedAt)).limit(limit);
  return { orders: await orderViews(rows) };
}
