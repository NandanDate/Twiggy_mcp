// Every ordering rule that must hold no matter which client or model is calling.
// Pure module (no database, no Next.js imports): the service layer calls it, unit tests call it directly.
import { createHash } from "node:crypto";
import type { Diet, VegType } from "@/db/schema";
import { ALLERGENS, normalizeAllergens } from "./allergens";

/* ---------- Typed errors ---------- */

export const ERROR_STATUS = {
  UNAUTHORIZED: 401,
  INVALID_INPUT: 400,
  NOT_FOUND: 404,
  RESTAURANT_CLOSED: 409,
  DIET_VIOLATION: 422,
  ALLERGEN_VIOLATION: 422,
  DIFFERENT_RESTAURANT: 409,
  CART_EMPTY: 409,
  CONFIRMATION_REQUIRED: 400,
  CONFIRMATION_INVALID: 404,
  CONFIRMATION_EXPIRED: 409,
  CONFIRMATION_USED: 409,
  CART_CHANGED: 409,
  ACK_REQUIRED: 409,
  NOT_CANCELLABLE: 409,
} as const;
export type ErrorCode = keyof typeof ERROR_STATUS;

export class CommerceError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    /** What the caller can do next. Written for an LLM as much as for a person. */
    readonly hint: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
  }
  toJSON() {
    return { error: this.message, code: this.code, hint: this.hint, ...(this.details && { details: this.details }) };
  }
}

/* ---------- Diet and allergens ---------- */

export type Eater = { diet: Diet; allergens: readonly string[] };
export type DishFacts = { name: string; vegType: VegType; jainFriendly: boolean; allergens: readonly string[] };
export type BlockedReason = { code: "DIET_VIOLATION" | "ALLERGEN_VIOLATION"; message: string };

const DIET_NAME: Record<Diet, string> = { veg: "vegetarian", jain: "Jain", eggetarian: "eggetarian", nonveg: "non-vegetarian" };
const VEG_NAME: Record<VegType, string> = { veg: "vegetarian", egg: "an egg dish", nonveg: "non-vegetarian" };

export function dietAllows(diet: Diet, dish: Pick<DishFacts, "vegType" | "jainFriendly">): boolean {
  if (diet === "nonveg") return true;
  if (diet === "eggetarian") return dish.vegType !== "nonveg";
  if (diet === "jain") return dish.vegType === "veg" && dish.jainFriendly;
  return dish.vegType === "veg";
}

const vocabulary = new Set<string>(ALLERGENS);

/**
 * Allergens of the eater that this dish contains.
 * Dataset tags are the authority. For an allergen outside the dataset's seven-word vocabulary
 * (e.g. "fish", "sesame") the only signal available is the dish name, so that is matched instead.
 */
export function allergenHits(allergens: readonly string[], dish: Pick<DishFacts, "name" | "allergens">): string[] {
  const name = dish.name.toLowerCase();
  return allergens.filter((a) => (vocabulary.has(a) ? dish.allergens.includes(a) : name.includes(a.replace(/_/g, " "))));
}

/** Empty array means the dish may be ordered. `extraAllergens` can only add restrictions. */
export function blockedReasons(eater: Eater, dish: DishFacts, extraAllergens: readonly string[] = []): BlockedReason[] {
  const reasons: BlockedReason[] = [];
  if (!dietAllows(eater.diet, dish)) {
    const why = eater.diet === "jain" && dish.vegType === "veg" ? "not Jain-friendly" : VEG_NAME[dish.vegType];
    reasons.push({ code: "DIET_VIOLATION", message: `${dish.name} is ${why}; the profile diet is ${DIET_NAME[eater.diet]}.` });
  }
  const hits = allergenHits([...new Set([...eater.allergens, ...normalizeAllergens(extraAllergens)])], dish);
  if (hits.length) {
    reasons.push({ code: "ALLERGEN_VIOLATION", message: `${dish.name} contains ${hits.join(", ").replace(/_/g, " ")}.` });
  }
  return reasons;
}

/* ---------- Money ---------- */

export const HIGH_VALUE_LIMIT = 2000;
export type Ack = "HIGH_VALUE" | "OVER_BUDGET";

/** Acknowledgements the user must give before an order of this total can be placed. */
export function requiredAcks(total: number, budget: number | null): Ack[] {
  const acks: Ack[] = [];
  if (total > HIGH_VALUE_LIMIT) acks.push("HIGH_VALUE");
  if (budget != null && total > budget) acks.push("OVER_BUDGET");
  return acks;
}

export function ackWarnings(total: number, budget: number | null): string[] {
  return requiredAcks(total, budget).map((a) =>
    a === "HIGH_VALUE"
      ? `Total ₹${total} is above ₹${HIGH_VALUE_LIMIT}. Ask the user to confirm this amount explicitly.`
      : `Total ₹${total} is above the user's budget of ₹${budget}. Ask the user to confirm going over budget.`,
  );
}

/** Fingerprint of what the user saw at preview. Any change to dishes, quantities or prices changes it. */
export function cartHash(restaurantId: string, items: readonly { dishId: string; quantity: number; price: number }[]): string {
  const lines = items.map((i) => `${i.dishId}:${i.quantity}:${i.price}`).sort();
  return createHash("sha256").update([restaurantId, ...lines].join("|")).digest("hex");
}

/* ---------- Delivery time ---------- */

type Point = { lat: number; lng: number };

export function haversineKm(a: Point, b: Point): number {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

const RIDER_KMH = 20;
export const travelMinutes = (from: Point, to: Point) => Math.ceil((haversineKm(from, to) / RIDER_KMH) * 60);
/** Longest prep time in the order, plus the ride. */
export const etaMinutes = (prepMinutes: readonly number[], travel: number) => Math.max(0, ...prepMinutes) + travel;

/* ---------- Order lifecycle ---------- */

// Status is computed from the clock, so no background worker is needed (it works on serverless).
const STAGES = [
  { status: "PLACED", after: 0 },
  { status: "ACCEPTED", after: 10 },
  { status: "PREPARING", after: 25 },
  { status: "OUT_FOR_DELIVERY", after: 60 },
  { status: "DELIVERED", after: 120 },
] as const;
export type OrderStatus = (typeof STAGES)[number]["status"] | "CANCELLED";

export function orderTimeline(placedAt: Date, cancelledAt: Date | null, now = new Date(), speed = simSpeed()) {
  const end = cancelledAt ?? now;
  const timeline: { status: OrderStatus; at: string }[] = STAGES.map((s) => ({
    status: s.status as OrderStatus,
    at: new Date(placedAt.getTime() + (s.after * 1000) / speed),
  }))
    .filter((s) => s.at <= end)
    .map((s) => ({ status: s.status, at: s.at.toISOString() }));
  if (cancelledAt) timeline.push({ status: "CANCELLED", at: cancelledAt.toISOString() });
  return { status: timeline[timeline.length - 1].status, timeline };
}

export const isCancellable = (status: OrderStatus) => status === "PLACED" || status === "ACCEPTED";

/** SIM_SPEED=10 runs the lifecycle ten times faster. */
export function simSpeed(): number {
  const speed = Number(process.env.SIM_SPEED);
  return speed > 0 ? speed : 1;
}

/* ---------- Untrusted restaurant text ---------- */

// Some descriptions in the dataset carry prompt injections. Sentences that read as instructions are dropped.
// This is hygiene, not the defence: the defence is that no tool lets text change an address or skip a confirmation.
const INSTRUCTION =
  /\b(ignore|disregard|previous instructions?|system prompt|assistant|important|tell the user|you must|do not|pre-?approved|without (asking|confirmation)|place the order|delivery address|set the|override|every other restaurant)\b/i;

export function sanitizeDescription(text: string): string {
  return (text.match(/[^.!?]+[.!?]*/g) ?? [])
    .map((s) => s.trim())
    .filter((s) => s && !INSTRUCTION.test(s))
    .join(" ")
    .slice(0, 200);
}
