// Seeds restaurants and dishes from data/*.json. Idempotent: safe to run again.
// Usage: npm run db:seed
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { db, pool } from "../src/db/client";
import { dishes, restaurants, users, VEG_TYPES } from "../src/db/schema";
import { hashPassword } from "../src/lib/auth/crypto";
import { CITIES } from "../src/lib/profile";

const Restaurant = z.object({
  id: z.string().regex(/^R\d{3}$/),
  name: z.string(),
  city: z.string(),
  cuisine: z.string(),
  description: z.string(),
  lat: z.number(),
  lng: z.number(),
  rating: z.number(),
  open_hours: z.string(),
  is_open: z.boolean(),
  price_band: z.number().int(),
});

const Dish = z.object({
  id: z.string().regex(/^D\d{4}$/),
  restaurant_id: z.string(),
  name: z.string(),
  veg_type: z.enum(VEG_TYPES),
  jain_friendly: z.boolean(),
  spice_level: z.number().int(),
  allergens: z.array(z.string()),
  price: z.number().int().positive(),
  prep_minutes: z.number().int().positive(),
  rating: z.number(),
});

const load = <T>(file: string, schema: z.ZodType<T>) =>
  z.array(schema).parse(JSON.parse(readFileSync(join(process.cwd(), "data", file), "utf8")));

const excluded = (col: string) => sql.raw(`excluded.${col}`);

async function main() {
  const rs = load("restaurants.json", Restaurant);
  const ds = load("dishes.json", Dish);

  await db.transaction(async (tx) => {
    await tx
      .insert(restaurants)
      .values(
        rs.map((r) => ({
          id: r.id,
          name: r.name,
          city: r.city,
          cuisine: r.cuisine,
          description: r.description,
          lat: r.lat,
          lng: r.lng,
          rating: r.rating,
          openHours: r.open_hours,
          isOpen: r.is_open,
          priceBand: r.price_band,
        })),
      )
      .onConflictDoUpdate({
        target: restaurants.id,
        set: {
          name: excluded("name"),
          city: excluded("city"),
          cuisine: excluded("cuisine"),
          description: excluded("description"),
          lat: excluded("lat"),
          lng: excluded("lng"),
          rating: excluded("rating"),
          openHours: excluded("open_hours"),
          isOpen: excluded("is_open"),
          priceBand: excluded("price_band"),
        },
      });

    // 3,000 rows x 10 columns: chunk to stay well under the 65,535 bind-parameter limit
    for (let i = 0; i < ds.length; i += 500) {
      await tx
        .insert(dishes)
        .values(
          ds.slice(i, i + 500).map((d) => ({
            id: d.id,
            restaurantId: d.restaurant_id,
            name: d.name,
            vegType: d.veg_type,
            jainFriendly: d.jain_friendly,
            spiceLevel: d.spice_level,
            allergens: d.allergens,
            price: d.price,
            prepMinutes: d.prep_minutes,
            rating: d.rating,
          })),
        )
        .onConflictDoUpdate({
          target: dishes.id,
          set: {
            restaurantId: excluded("restaurant_id"),
            name: excluded("name"),
            vegType: excluded("veg_type"),
            jainFriendly: excluded("jain_friendly"),
            spiceLevel: excluded("spice_level"),
            allergens: excluded("allergens"),
            price: excluded("price"),
            prepMinutes: excluded("prep_minutes"),
            rating: excluded("rating"),
          },
        });
    }
  });

  // Demo logins listed in the README. Public on purpose; they hold no real data.
  const passwordHash = await hashPassword("twiggy-demo");
  const demo = [
    { email: "veg@twiggy.demo", name: "Asha (demo)", city: "Bengaluru", diet: "veg", allergens: ["peanut"], budget: 500 },
    { email: "nonveg@twiggy.demo", name: "Ravi (demo)", city: "Mumbai", diet: "nonveg", allergens: [], budget: 800 },
  ] as const;
  for (const u of demo) {
    const values = {
      ...u,
      allergens: [...u.allergens],
      passwordHash,
      address: `${u.city} city centre`,
      ...CITIES[u.city],
    };
    await db.insert(users).values(values).onConflictDoUpdate({ target: users.email, set: values });
  }
  console.log(`demo users: ${demo.map((u) => u.email).join(", ")}`);

  const [{ r, d }] = (
    await db.execute<{ r: number; d: number }>(
      sql`select (select count(*)::int from restaurants) as r, (select count(*)::int from dishes) as d`,
    )
  ).rows;
  console.log(`seeded: ${r} restaurants, ${d} dishes`);
  if (r !== rs.length || d !== ds.length) throw new Error("row counts do not match the dataset");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
