// Input shapes for every commerce operation. Shared by the REST routes and the MCP tools,
// so both surfaces validate the same way. Field names are snake_case, as the MCP tools expose them.
import { z } from "zod";
import { CommerceError } from "./rules";

const flag = z.boolean().optional();

export const SearchInput = z.object({
  query: z.string().trim().max(100).optional().describe("Dish, restaurant or cuisine words, e.g. 'paneer' or 'biryani'."),
  cuisine: z.string().trim().max(40).optional(),
  veg_only: flag.describe("Only vegetarian dishes. Can tighten the profile diet, never loosen it."),
  max_price: z.number().positive().optional().describe("Highest price of one dish, in rupees."),
  min_rating: z.number().min(0).max(5).optional().describe("Lowest restaurant rating."),
  max_eta_minutes: z.number().positive().optional().describe("Longest delivery time to the user's address."),
  min_spice: z.number().int().min(0).max(5).optional(),
  max_spice: z.number().int().min(0).max(5).optional(),
  exclude_allergens: z.array(z.string().max(40)).max(20).optional().describe("Extra allergens to avoid, on top of the profile."),
  city: z.string().trim().max(40).optional().describe("Defaults to the city in the user's profile."),
  limit: z.number().int().min(1).max(25).optional(),
});
export type SearchInput = z.infer<typeof SearchInput>;

export const MenuInput = z.object({
  restaurant_id: z.string().trim().min(1).max(20),
  allowed_only: flag.describe("Leave out dishes the user's diet or allergens rule out."),
});
export type MenuInput = z.infer<typeof MenuInput>;

export const AddToCartInput = z.object({
  dish_id: z.string().trim().min(1).max(20),
  quantity: z.number().int().min(-20).max(20).default(1).describe("Added to the current quantity. Negative removes."),
  set_quantity: flag.describe("Treat quantity as the new absolute quantity. 0 removes the dish."),
  replace_cart: flag.describe("Empty the cart first if it holds dishes from another restaurant."),
});
export type AddToCartInput = z.infer<typeof AddToCartInput>;

export const ACKS = ["HIGH_VALUE", "OVER_BUDGET"] as const;
export const PlaceOrderInput = z.object({
  confirmation_id: z.string().trim().max(100).optional().describe("From preview_order. Required."),
  acknowledged: z
    .preprocess((v) => (typeof v === "string" ? [v] : v), z.array(z.enum(ACKS)).max(2))
    .optional()
    .describe("Every value of requires_ack that the user has explicitly agreed to."),
});
export type PlaceOrderInput = z.infer<typeof PlaceOrderInput>;

export const TrackInput = z.object({ order_id: z.uuid().optional().describe("Defaults to the latest order.") });
export const CancelInput = z.object({ order_id: z.uuid() });
export const HistoryInput = z.object({ limit: z.number().int().min(1).max(50).optional() });

/** Validates untrusted input, turning a Zod failure into a typed INVALID_INPUT error. */
export function parse<S extends z.ZodType>(schema: S, data: unknown): z.infer<S> {
  const result = schema.safeParse(data ?? {});
  if (result.success) return result.data;
  const issues = result.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }));
  throw new CommerceError(
    "INVALID_INPUT",
    `Invalid input: ${issues.map((i) => `${i.field || "body"}: ${i.message}`).join("; ")}`,
    "Fix the listed fields and call again.",
    { issues },
  );
}
