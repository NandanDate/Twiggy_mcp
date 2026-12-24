import { describe, expect, it } from "vitest";
import { mealTime, moment, suggestions } from "@/lib/genie/suggest";
import { replyLanguage } from "@/lib/genie/suggest";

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

describe("reply language", () => {
  it("stays English for English requests with Indian food words", () => {
    for (const m of ["jain food, gluten free", "a dessert under 150", "chicken biryani for two", "order 10 paneer biryanis for the office", "make it two", "I want prawn curry"]) {
      expect(replyLanguage([m]), m).toBe("English");
    }
  });
  it("picks Hinglish and Hindi from the user's own words", () => {
    for (const m of ["kuch teekha mangwa do 300 ke andar, peanut nahi chahiye", "do chicken biryani order kar do", "kuch accha sa khila do yaar", "mujhe prawn curry chahiye", "jain khana chahiye, halka sa lunch"]) {
      expect(replyLanguage([m]), m).toBe("Hinglish");
    }
    expect(replyLanguage(["मुझे डोसा चाहिए"])).toBe("Hindi");
  });
  it("a short yes keeps the language; a new full sentence changes it", () => {
    expect(replyLanguage(["mujhe dosa chahiye", "yes"])).toBe("Hinglish");
    expect(replyLanguage(["mujhe dosa chahiye", "actually make it two plates please"])).toBe("English");
  });
});
