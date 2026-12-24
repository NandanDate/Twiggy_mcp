// Profile rules shared by the sign-up form, the profile page, the REST API and POST /api/eval/token.
// Pure module (no database, no Next.js imports) so it can be unit-tested directly.
import { z } from "zod";
import { DIETS, type Diet } from "@/db/schema";
import { normalizeAllergens } from "@/lib/commerce/allergens";

// City centres: the default delivery point when a user gives a city but no coordinates.
export const CITIES = {
  Bengaluru: { lat: 12.9716, lng: 77.5946 },
  Mumbai: { lat: 19.076, lng: 72.8777 },
  Delhi: { lat: 28.6139, lng: 77.209 },
  Hyderabad: { lat: 17.385, lng: 78.4867 },
  Chennai: { lat: 13.0827, lng: 80.2707 },
  Pune: { lat: 18.5204, lng: 73.8567 },
} as const;
export type City = keyof typeof CITIES;
export const CITY_NAMES = Object.keys(CITIES) as City[];

const CITY_ALIASES: Record<string, City> = {
  bangalore: "Bengaluru",
  bombay: "Mumbai",
  "new delhi": "Delhi",
  madras: "Chennai",
  poona: "Pune",
};

export function resolveCity(input: string): City | null {
  const key = input.trim().toLowerCase();
  return CITY_NAMES.find((c) => c.toLowerCase() === key) ?? CITY_ALIASES[key] ?? null;
}

const DIET_ALIASES: Record<string, Diet> = {
  vegetarian: "veg",
  "non-veg": "nonveg",
  non_veg: "nonveg",
  "non veg": "nonveg",
  nonvegetarian: "nonveg",
  "non-vegetarian": "nonveg",
  egg: "eggetarian",
  eggitarian: "eggetarian",
};

export const diet = z.preprocess((v) => {
  if (typeof v !== "string") return v;
  const key = v.trim().toLowerCase();
  return DIET_ALIASES[key] ?? key;
}, z.enum(DIETS));

const city = z.string().transform((v, ctx) => {
  const c = resolveCity(v);
  if (c) return c;
  ctx.addIssue({ code: "custom", message: `city must be one of: ${CITY_NAMES.join(", ")}` });
  return z.NEVER;
});

export const allergens = z.array(z.string().max(40)).max(20).default([]).transform(normalizeAllergens);
const budget = z.number().int().positive().max(100000).nullish().transform((v) => v ?? null);

/** Body of POST /api/eval/token, as fixed by the brief. `address` is an optional extra. */
export const EvalProfile = z.object({
  diet,
  allergens,
  city,
  budget,
  address: z.string().max(300).optional(),
});

/** Editable profile fields. lat/lng fall back to the city centre when not given. */
export const ProfileInput = z.object({
  name: z.string().trim().max(80).optional(),
  address: z.string().trim().max(300).default(""),
  city,
  lat: z.number().min(-90).max(90).nullish(),
  lng: z.number().min(-180).max(180).nullish(),
  diet,
  allergens,
  budget,
});
export type ProfileInput = z.infer<typeof ProfileInput>;

/** Fills coordinates from the city centre unless both were provided. */
export function withCoordinates<T extends { city: City; lat?: number | null; lng?: number | null }>(p: T) {
  const centre = CITIES[p.city];
  const given = p.lat != null && p.lng != null;
  return { ...p, lat: given ? p.lat! : centre.lat, lng: given ? p.lng! : centre.lng };
}

export const Credentials = z.object({
  email: z.email("Enter a valid email address.").trim().toLowerCase().max(200),
  password: z.string().min(8, "Password must be at least 8 characters.").max(200),
});
