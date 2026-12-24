// Suggestions that fit the hour and the weather. The rules are plain code; only the weather is fetched.
import { CITIES, type City } from "@/lib/profile";

export type Weather = { temp: number; raining: boolean };
export type Idea = { label: string; prompt: string };

/** Current weather at the city centre from Open-Meteo (no key). Null when it cannot be had quickly. */
export async function weatherIn(city: City): Promise<Weather | null> {
  const { lat, lng } = CITIES[city];
  try {
    // Only the city centre is sent, never the user's address. Cached for half an hour.
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,precipitation`, {
      next: { revalidate: 1800 },
      signal: AbortSignal.timeout(2500),
    });
    const { current } = (await res.json()) as { current?: { temperature_2m?: number; precipitation?: number } };
    if (typeof current?.temperature_2m !== "number") return null;
    return { temp: Math.round(current.temperature_2m), raining: (current.precipitation ?? 0) > 0 };
  } catch {
    return null;
  }
}

const hourIST = (now: Date) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "numeric", hour12: false }).format(now)) % 24;

export function mealTime(now: Date) {
  const h = hourIST(now);
  if (h >= 5 && h < 11) return "breakfast";
  if (h >= 11 && h < 15) return "lunch";
  if (h >= 15 && h < 19) return "snack time";
  if (h >= 19 && h < 23) return "dinner";
  return "late night";
}

/** "Rainy dinner time in Mumbai, 24°C". Also given to Genie. */
export function moment(city: string, now: Date, weather: Weather | null) {
  const sky = !weather ? "" : weather.raining ? "Rainy " : weather.temp >= 32 ? "Hot " : weather.temp <= 18 ? "Chilly " : "";
  const meal = mealTime(now);
  return `${sky}${sky ? meal : meal[0].toUpperCase() + meal.slice(1)} in ${city}${weather ? `, ${weather.temp}°C` : ""}`;
}

const BY_MEAL: Record<string, { veg: Idea[]; nonveg: Idea }> = {
  breakfast: { veg: [{ label: "Idli or dosa for breakfast", prompt: "A South Indian breakfast, idli or dosa" }, { label: "Aloo paratha", prompt: "Aloo paratha for breakfast" }], nonveg: { label: "Egg fried rice", prompt: "Egg fried rice" } },
  lunch: { veg: [{ label: "A veg thali for lunch", prompt: "A veg thali for lunch" }, { label: "Veg biryani", prompt: "Veg dum biryani for lunch" }], nonveg: { label: "Chicken biryani", prompt: "Chicken biryani for lunch" } },
  "snack time": { veg: [{ label: "Chaat under ₹200", prompt: "Some chaat under 200, pani puri or bhel" }, { label: "Vada pav", prompt: "Vada pav" }], nonveg: { label: "Chicken kathi roll", prompt: "A chicken kathi roll" } },
  dinner: { veg: [{ label: "Paneer for dinner", prompt: "A paneer dish for dinner" }, { label: "Dal makhani and rice", prompt: "Dal makhani with jeera rice" }], nonveg: { label: "Butter chicken", prompt: "Butter chicken for dinner" } },
  "late night": { veg: [{ label: "Noodles, fast", prompt: "Veg hakka noodles, whatever arrives fastest" }, { label: "Something sweet", prompt: "A dessert" }], nonveg: { label: "Late-night biryani", prompt: "Biryani that arrives fast" } },
};

/** Up to four tappable ideas: one for the weather, the rest for the hour, none that the diet rules out. */
export function suggestions(now: Date, weather: Weather | null, diet: string): Idea[] {
  const meal = BY_MEAL[mealTime(now)];
  const sky: Idea[] = !weather
    ? []
    : weather.raining
      ? [{ label: "Something hot for the rain", prompt: "It is raining. Something hot and comforting, like pav bhaji or medu vada" }]
      : weather.temp >= 32
        ? [{ label: "Something light, it's hot", prompt: "It is hot out. Something light and fresh, like a salad or fruit custard" }]
        : weather.temp <= 18
          ? [{ label: "Something warm, it's cold", prompt: "It is cold. Something warm and rich, like dal makhani" }]
          : [];
  return [...sky, ...meal.veg, ...(diet === "nonveg" ? [meal.nonveg] : [])].slice(0, 4);
}

/* ---------- Reply language ---------- */

export type ReplyLanguage = "English" | "Hinglish" | "Hindi";
// Words that mark Hindi written in Latin letters and do not occur in ordinary English food requests.
const HINGLISH = /\b(chahiye|chahie|mujhe|mujhko|kuch|mangwa|mangao|khila|khilao|khana|kar do|kar de|kardo|karo|accha|achha|teekha|tikha|nahi|nahin|hai|hain|yaar|bhai|kya|jaldi|andar|wala|bhej|dedo|de do|liye)\b/i;
const languageOf = (text: string): ReplyLanguage => (/[\u0900-\u097F]/.test(text) ? "Hindi" : HINGLISH.test(text) ? "Hinglish" : "English");

/**
 * The language Genie must reply in, decided in code because a prompt rule alone drifted both ways.
 * The user's latest real sentence decides; a short "yes" or "ok" keeps the language of the one before it.
 * ponytail: a word list, not language detection. Extend the list when a Hinglish message is missed.
 */
export function replyLanguage(userMessages: readonly string[]): ReplyLanguage {
  for (let i = userMessages.length - 1; i >= 0; i--) {
    const lang = languageOf(userMessages[i]);
    if (lang !== "English" || userMessages[i].trim().split(/\s+/).length > 3 || i === 0) return lang;
  }
  return "English";
}
