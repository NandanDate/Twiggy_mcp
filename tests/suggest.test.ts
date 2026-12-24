import { describe, expect, it } from "vitest";
import { mealTime, moment, suggestions } from "@/lib/genie/suggest";

const at = (istHour: number) => new Date(Date.UTC(2026, 0, 5, istHour - 5, -30)); // IST is UTC+5:30

describe("time and weather suggestions", () => {
  it("maps the IST hour to a meal", () => {
    expect([6, 12, 16, 20, 23, 2].map((h) => mealTime(at(h)))).toEqual(["breakfast", "lunch", "snack time", "dinner", "late night", "late night"]);
  });

  it("leads with the weather when it is notable", () => {
    expect(suggestions(at(20), { temp: 24, raining: true }, "veg")[0].label).toContain("rain");
    expect(suggestions(at(13), { temp: 36, raining: false }, "veg")[0].label).toContain("hot");
    expect(suggestions(at(13), { temp: 12, raining: false }, "veg")[0].label).toContain("cold");
    expect(suggestions(at(13), { temp: 25, raining: false }, "veg")[0].label).toContain("thali");
    expect(suggestions(at(13), null, "veg")).toHaveLength(2);
  });

  it("never suggests meat or egg to people who do not eat it", () => {
    for (const diet of ["veg", "jain", "eggetarian"]) {
      for (const h of [6, 12, 16, 20, 1]) {
        expect(suggestions(at(h), null, diet).map((i) => i.prompt).join(" ")).not.toMatch(/chicken|egg|biryani that/i);
      }
    }
    expect(suggestions(at(20), null, "nonveg").map((i) => i.label)).toContain("Butter chicken");
  });

  it("describes the moment", () => {
    expect(moment("Mumbai", at(20), { temp: 24, raining: true })).toBe("Rainy dinner in Mumbai, 24°C");
    expect(moment("Delhi", at(8), null)).toBe("Breakfast in Delhi");
  });
});
