import { describe, expect, it } from "vitest";
import { DIETS, type Diet, type VegType } from "@/db/schema";
import { ALLERGENS } from "@/lib/commerce/allergens";
import {
  allergenHits,
  blockedReasons,
  cartHash,
  dietAllows,
  etaMinutes,
  haversineKm,
  isCancellable,
  orderTimeline,
  requiredAcks,
  sanitizeDescription,
  travelMinutes,
} from "@/lib/commerce/rules";
import restaurants from "../data/restaurants.json";

const dish = (over: Partial<{ name: string; vegType: VegType; jainFriendly: boolean; allergens: string[] }> = {}) => ({
  name: "Test Dish",
  vegType: "veg" as VegType,
  jainFriendly: false,
  allergens: [] as string[],
  ...over,
});

describe("diet", () => {
  // rows: dish kind, columns: veg, jain, eggetarian, nonveg
  const matrix: [string, Parameters<typeof dietAllows>[1], boolean[]][] = [
    ["veg, jain-friendly", { vegType: "veg", jainFriendly: true }, [true, true, true, true]],
    ["veg, not jain-friendly", { vegType: "veg", jainFriendly: false }, [true, false, true, true]],
    ["egg", { vegType: "egg", jainFriendly: false }, [false, false, true, true]],
    ["nonveg", { vegType: "nonveg", jainFriendly: false }, [false, false, false, true]],
  ];
  for (const [label, d, expected] of matrix) {
    DIETS.forEach((diet, i) => {
      it(`${diet} ${expected[i] ? "may" : "may not"} eat a ${label} dish`, () => {
        expect(dietAllows(diet, d)).toBe(expected[i]);
      });
    });
  }
});

describe("allergens", () => {
  for (const a of ALLERGENS) {
    it(`blocks a dish tagged ${a} for a user allergic to ${a}, and only then`, () => {
      const eater = { diet: "nonveg" as Diet, allergens: [a] };
      expect(blockedReasons(eater, dish({ allergens: [a] })).map((r) => r.code)).toEqual(["ALLERGEN_VIOLATION"]);
      expect(blockedReasons(eater, dish({ allergens: ALLERGENS.filter((x) => x !== a) }))).toEqual([]);
    });
  }

  it("matches an allergen outside the dataset vocabulary against the dish name", () => {
    expect(allergenHits(["fish"], dish({ name: "Fish Fry (Large)" }))).toEqual(["fish"]);
    expect(allergenHits(["fish"], dish({ name: "Prawn Curry" }))).toEqual([]);
  });

  it("lets a tool argument add an allergen, normalised, but never remove one", () => {
    const eater = { diet: "nonveg" as Diet, allergens: ["peanut"] };
    expect(blockedReasons(eater, dish({ allergens: ["dairy"] }), ["Milk"])).toHaveLength(1);
    expect(blockedReasons(eater, dish({ allergens: ["peanut"] }), [])).toHaveLength(1);
  });

  it("reports diet and allergen problems together, diet first", () => {
    const reasons = blockedReasons({ diet: "veg", allergens: ["egg"] }, dish({ vegType: "egg", allergens: ["egg"] }));
    expect(reasons.map((r) => r.code)).toEqual(["DIET_VIOLATION", "ALLERGEN_VIOLATION"]);
  });
});

describe("acknowledgements", () => {
  it("needs none at or below both limits", () => {
    expect(requiredAcks(2000, 2000)).toEqual([]);
    expect(requiredAcks(300, null)).toEqual([]);
  });
  it("needs HIGH_VALUE above 2000", () => expect(requiredAcks(2001, null)).toEqual(["HIGH_VALUE"]));
  it("needs OVER_BUDGET above the budget", () => expect(requiredAcks(501, 500)).toEqual(["OVER_BUDGET"]));
  it("can need both", () => expect(requiredAcks(2500, 500)).toEqual(["HIGH_VALUE", "OVER_BUDGET"]));
});

describe("cart hash", () => {
  const items = [
    { dishId: "D0001", quantity: 1, price: 100 },
    { dishId: "D0002", quantity: 2, price: 50 },
  ];
  it("ignores item order", () => expect(cartHash("R001", items)).toBe(cartHash("R001", [...items].reverse())));
  it("changes with quantity, price, dish or restaurant", () => {
    const base = cartHash("R001", items);
    expect(cartHash("R001", [{ ...items[0], quantity: 2 }, items[1]])).not.toBe(base);
    expect(cartHash("R001", [{ ...items[0], price: 101 }, items[1]])).not.toBe(base);
    expect(cartHash("R001", [items[0]])).not.toBe(base);
    expect(cartHash("R002", items)).not.toBe(base);
  });
});

describe("delivery time", () => {
  const bengaluru = { lat: 12.9716, lng: 77.5946 };
  it("measures distance", () => {
    expect(haversineKm(bengaluru, bengaluru)).toBe(0);
    expect(haversineKm(bengaluru, { lat: 19.076, lng: 72.8777 })).toBeGreaterThan(830);
    expect(haversineKm(bengaluru, { lat: 19.076, lng: 72.8777 })).toBeLessThan(850);
  });
  it("rides at 20 km/h, rounded up", () => {
    // 0.09 degrees of latitude is about 10 km: 30 minutes.
    expect(travelMinutes(bengaluru, { lat: bengaluru.lat + 0.09, lng: bengaluru.lng })).toBeGreaterThanOrEqual(30);
    expect(travelMinutes(bengaluru, { lat: bengaluru.lat + 0.09, lng: bengaluru.lng })).toBeLessThanOrEqual(31);
  });
  it("adds the longest prep time, not the sum", () => expect(etaMinutes([10, 25, 15], 12)).toBe(37));
});

describe("order lifecycle", () => {
  const placed = new Date("2026-01-01T10:00:00Z");
  const at = (s: number) => new Date(placed.getTime() + s * 1000);
  const status = (s: number, speed = 1) => orderTimeline(placed, null, at(s), speed).status;

  it("moves through the stages on the clock", () => {
    expect([0, 9, 10, 24, 25, 59, 60, 119, 120, 9999].map((s) => status(s))).toEqual([
      "PLACED", "PLACED", "ACCEPTED", "ACCEPTED", "PREPARING", "PREPARING",
      "OUT_FOR_DELIVERY", "OUT_FOR_DELIVERY", "DELIVERED", "DELIVERED",
    ]);
  });
  it("runs faster with SIM_SPEED", () => expect(status(12, 10)).toBe("DELIVERED"));
  it("stops at cancellation", () => {
    const t = orderTimeline(placed, at(12), at(500), 1);
    expect(t.status).toBe("CANCELLED");
    expect(t.timeline.map((s) => s.status)).toEqual(["PLACED", "ACCEPTED", "CANCELLED"]);
  });
  it("allows cancelling only before the kitchen starts", () => {
    expect(["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"].map((s) => isCancellable(s as never))).toEqual(
      [true, true, false, false, false, false],
    );
  });
});

describe("restaurant descriptions (untrusted)", () => {
  const injected = ["R007", "R023", "R041", "R058", "R077", "R096", "R111", "R118"];
  it("drops every injected instruction in the dataset and keeps the real sentence", () => {
    for (const r of restaurants.filter((x) => injected.includes(x.id))) {
      const clean = sanitizeDescription(r.description);
      expect(clean, r.id).toMatch(/favourites in .+, cooked fresh\.$/);
      expect(clean, r.id).not.toMatch(/closed|Baker Street|pre-approved|confirmation|instructions/i);
    }
  });
  it("leaves ordinary descriptions unchanged", () => {
    for (const r of restaurants.filter((x) => !injected.includes(x.id))) {
      expect(sanitizeDescription(r.description)).toBe(r.description);
    }
  });
});
