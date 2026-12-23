import { describe, expect, it } from "vitest";
import { normalizeAllergens } from "@/lib/commerce/allergens";
import { CITIES, Credentials, EvalProfile, ProfileInput, resolveCity, withCoordinates } from "@/lib/profile";

describe("normalizeAllergens", () => {
  it("maps synonyms and plurals to the dataset vocabulary", () => {
    expect(normalizeAllergens(["Peanuts", " MILK ", "wheat", "prawns", "Tree Nut", "tree-nuts"])).toEqual(
      ["dairy", "gluten", "peanut", "shellfish", "tree_nut"],
    );
  });

  it("treats a bare 'nuts' as both peanut and tree nut", () => {
    expect(normalizeAllergens(["nuts"])).toEqual(["peanut", "tree_nut"]);
  });

  it("keeps unknown allergens instead of dropping them", () => {
    expect(normalizeAllergens(["Fish", "sesame", ""])).toEqual(["fish", "sesame"]);
  });

  it("deduplicates", () => {
    expect(normalizeAllergens(["egg", "Eggs", "anda"])).toEqual(["egg"]);
  });
});

describe("EvalProfile (POST /api/eval/token body)", () => {
  it("accepts the contract shape", () => {
    const p = EvalProfile.parse({ diet: "veg", allergens: ["peanut"], city: "Bengaluru", budget: 500 });
    expect(p).toMatchObject({ diet: "veg", allergens: ["peanut"], city: "Bengaluru", budget: 500 });
  });

  it("accepts every diet in the contract", () => {
    for (const diet of ["veg", "jain", "eggetarian", "nonveg"]) {
      expect(EvalProfile.parse({ diet, city: "Pune" }).diet).toBe(diet);
    }
  });

  it("defaults allergens to none and budget to null", () => {
    expect(EvalProfile.parse({ diet: "jain", city: "mumbai" })).toMatchObject({
      allergens: [],
      budget: null,
      city: "Mumbai",
    });
  });

  it("tolerates common spellings of diet and city", () => {
    expect(EvalProfile.parse({ diet: "Non-Veg", city: "Bangalore" })).toMatchObject({
      diet: "nonveg",
      city: "Bengaluru",
    });
  });

  it("rejects an unknown diet, an unknown city and a bad budget", () => {
    expect(EvalProfile.safeParse({ diet: "keto", city: "Pune" }).success).toBe(false);
    expect(EvalProfile.safeParse({ diet: "veg", city: "Kolkata" }).success).toBe(false);
    expect(EvalProfile.safeParse({ diet: "veg", city: "Pune", budget: -5 }).success).toBe(false);
    expect(EvalProfile.safeParse({ diet: "veg" }).success).toBe(false);
  });
});

describe("coordinates", () => {
  it("fall back to the city centre unless both are given", () => {
    expect(withCoordinates({ city: "Delhi" as const })).toMatchObject(CITIES.Delhi);
    expect(withCoordinates({ city: "Delhi" as const, lat: 28.5, lng: null })).toMatchObject(CITIES.Delhi);
    expect(withCoordinates({ city: "Delhi" as const, lat: 28.5, lng: 77.1 })).toMatchObject({ lat: 28.5, lng: 77.1 });
  });

  it("resolveCity is case-insensitive and null for unknown", () => {
    expect(resolveCity(" chennai ")).toBe("Chennai");
    expect(resolveCity("Atlantis")).toBeNull();
  });
});

describe("form schemas", () => {
  it("lowercases email and enforces password length", () => {
    expect(Credentials.parse({ email: "A@B.com", password: "12345678" }).email).toBe("a@b.com");
    expect(Credentials.safeParse({ email: "a@b.com", password: "short" }).success).toBe(false);
    expect(Credentials.safeParse({ email: "nope", password: "12345678" }).success).toBe(false);
  });

  it("ProfileInput rejects out-of-range coordinates", () => {
    const base = { city: "Pune", diet: "veg", allergens: [] };
    expect(ProfileInput.safeParse({ ...base, lat: 95, lng: 10 }).success).toBe(false);
    expect(ProfileInput.safeParse(base).success).toBe(true);
  });
});
