import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  doublePrecision,
  index,
  integer,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const DIETS = ["veg", "jain", "eggetarian", "nonveg"] as const;
export type Diet = (typeof DIETS)[number];

export const VEG_TYPES = ["veg", "egg", "nonveg"] as const;
export type VegType = (typeof VEG_TYPES)[number];

const createdAt = timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // null for users created by POST /api/eval/token
    email: text("email").unique(),
    passwordHash: text("password_hash"),
    name: text("name"),
    address: text("address").notNull().default(""),
    city: text("city").notNull(),
    lat: doublePrecision("lat").notNull(),
    lng: doublePrecision("lng").notNull(),
    diet: text("diet", { enum: DIETS }).notNull().default("nonveg"),
    allergens: text("allergens").array().notNull().default(sql`'{}'::text[]`),
    budget: integer("budget"),
    isEval: boolean("is_eval").notNull().default(false),
    createdAt,
  },
  (t) => [check("users_diet_check", sql`${t.diet} in ('veg','jain','eggetarian','nonveg')`)],
);

export const apiTokens = pgTable(
  "api_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    // sha256 of the bearer token; the token itself is shown once and never stored
    tokenHash: text("token_hash").notNull().unique(),
    label: text("label").notNull().default(""),
    createdAt,
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  },
  (t) => [index("api_tokens_user_idx").on(t.userId)],
);

export const restaurants = pgTable(
  "restaurants",
  {
    id: text("id").primaryKey(), // R001..R120, kept from the dataset
    name: text("name").notNull(),
    city: text("city").notNull(),
    cuisine: text("cuisine").notNull(),
    description: text("description").notNull(), // untrusted: some contain prompt injections
    lat: doublePrecision("lat").notNull(),
    lng: doublePrecision("lng").notNull(),
    rating: real("rating").notNull(),
    openHours: text("open_hours").notNull(),
    isOpen: boolean("is_open").notNull(),
    priceBand: integer("price_band").notNull(),
  },
  (t) => [index("restaurants_city_open_idx").on(t.city, t.isOpen)],
);

export const dishes = pgTable(
  "dishes",
  {
    id: text("id").primaryKey(), // D0001..D3000, kept from the dataset
    restaurantId: text("restaurant_id")
      .notNull()
      .references(() => restaurants.id),
    name: text("name").notNull(),
    vegType: text("veg_type", { enum: VEG_TYPES }).notNull(),
    jainFriendly: boolean("jain_friendly").notNull(),
    spiceLevel: integer("spice_level").notNull(),
    allergens: text("allergens").array().notNull().default(sql`'{}'::text[]`),
    price: integer("price").notNull(), // rupees
    prepMinutes: integer("prep_minutes").notNull(),
    rating: real("rating").notNull(),
  },
  (t) => [
    index("dishes_restaurant_idx").on(t.restaurantId),
    check("dishes_veg_type_check", sql`${t.vegType} in ('veg','egg','nonveg')`),
  ],
);

export const carts = pgTable("carts", {
  id: uuid("id").primaryKey().defaultRandom(),
  // one active cart per user
  userId: uuid("user_id")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  // a cart holds dishes from one restaurant only
  restaurantId: text("restaurant_id").references(() => restaurants.id),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const cartItems = pgTable(
  "cart_items",
  {
    cartId: uuid("cart_id")
      .notNull()
      .references(() => carts.id, { onDelete: "cascade" }),
    dishId: text("dish_id")
      .notNull()
      .references(() => dishes.id),
    quantity: integer("quantity").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.cartId, t.dishId] }),
    check("cart_items_quantity_check", sql`${t.quantity} > 0`),
  ],
);

/* Group orders: a host opens one for a restaurant and shares the code. Guests join without an account,
   each with their own diet and allergens, and their picks are checked against those, not the host's.
   The host's cart, preview and order include every guest's picks. Ending or placing deletes the group. */
export const groupCarts = pgTable("group_carts", {
  id: uuid("id").primaryKey().defaultRandom(),
  // one open group per host
  hostUserId: uuid("host_user_id")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  restaurantId: text("restaurant_id")
    .notNull()
    .references(() => restaurants.id),
  shareCode: text("share_code").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const groupMembers = pgTable("group_members", {
  // random and unguessable: it is also the guest's credential, kept in an httpOnly cookie
  id: uuid("id").primaryKey().defaultRandom(),
  groupId: uuid("group_id")
    .notNull()
    .references(() => groupCarts.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  diet: text("diet", { enum: DIETS }).notNull(),
  allergens: text("allergens").array().notNull().default(sql`'{}'::text[]`),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const groupItems = pgTable(
  "group_items",
  {
    memberId: uuid("member_id")
      .notNull()
      .references(() => groupMembers.id, { onDelete: "cascade" }),
    dishId: text("dish_id")
      .notNull()
      .references(() => dishes.id),
    quantity: integer("quantity").notNull(),
  },
  (t) => [primaryKey({ columns: [t.memberId, t.dishId] }), check("group_items_quantity_check", sql`${t.quantity} > 0`)],
);

export const confirmations = pgTable(
  "confirmations",
  {
    id: text("id").primaryKey(), // random, unguessable; issued by preview_order
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    cartHash: text("cart_hash").notNull(), // place_order fails if the cart changed since preview
    total: integer("total").notNull(),
    requiresAck: text("requires_ack").array().notNull().default(sql`'{}'::text[]`),
    createdAt,
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }), // single use
  },
  (t) => [index("confirmations_user_idx").on(t.userId)],
);

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    restaurantId: text("restaurant_id")
      .notNull()
      .references(() => restaurants.id),
    confirmationId: text("confirmation_id")
      .notNull()
      .unique()
      .references(() => confirmations.id),
    total: integer("total").notNull(),
    // delivery address is a snapshot of the profile at order time, never a tool argument
    address: text("address").notNull(),
    lat: doublePrecision("lat").notNull(),
    lng: doublePrecision("lng").notNull(),
    etaMinutes: integer("eta_minutes").notNull(),
    // status is not stored: it is computed from placedAt by the simulator
    placedAt: timestamp("placed_at", { withTimezone: true }).notNull().defaultNow(),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  },
  (t) => [index("orders_user_placed_idx").on(t.userId, t.placedAt)],
);

export const orderItems = pgTable(
  "order_items",
  {
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    dishId: text("dish_id")
      .notNull()
      .references(() => dishes.id),
    name: text("name").notNull(), // snapshot
    price: integer("price").notNull(), // snapshot
    quantity: integer("quantity").notNull(),
  },
  (t) => [primaryKey({ columns: [t.orderId, t.dishId] })],
);
