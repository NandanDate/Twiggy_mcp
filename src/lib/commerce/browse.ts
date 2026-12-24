// Read-only catalogue listing for the home page. Search with filters and delivery time lives in search.ts (Phase 2).
import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db/client";
import type { VegType } from "@/db/schema";

export type BrowseDish = { name: string; vegType: VegType; price: number };
export type BrowseRestaurant = {
  id: string;
  name: string;
  cuisine: string;
  rating: number;
  openHours: string;
  isOpen: boolean;
  priceBand: number;
  fromPrice: number;
  vegShare: number; // 0..1, share of the menu that is vegetarian
  top: BrowseDish[]; // three best-rated dishes
};
export type PopularDish = BrowseDish & {
  id: string;
  rating: number;
  spiceLevel: number;
  prepMinutes: number;
  restaurant: string;
  jainFriendly: boolean;
  allergens: string[];
};

const like = (q?: string) => (q ? `%${q.replace(/[%_\\]/g, "\\$&")}%` : null);

/**
 * Restaurants in a city, open ones first, best rated first. `q` matches a restaurant or dish name.
 * The free-text `description` column is deliberately not selected: it is untrusted data.
 */
export async function restaurantsIn(city: string, cuisine?: string, q?: string): Promise<BrowseRestaurant[]> {
  const pat = like(q);
  const { rows } = await db.execute<BrowseRestaurant>(sql`
    select r.id, r.name, r.cuisine, r.rating, r.open_hours as "openHours", r.is_open as "isOpen",
           r.price_band as "priceBand", s."fromPrice", s."vegShare", t.top
    from restaurants r
    cross join lateral (
      select min(d.price)::int as "fromPrice",
             (count(*) filter (where d.veg_type = 'veg'))::float / count(*) as "vegShare"
      from dishes d where d.restaurant_id = r.id
    ) s
    cross join lateral (
      select json_agg(json_build_object('name', x.name, 'vegType', x.veg_type, 'price', x.price)) as top
      from (
        select d.name, d.veg_type, d.price from dishes d
        where d.restaurant_id = r.id order by d.rating desc, d.id limit 3
      ) x
    ) t
    where r.city = ${city} ${cuisine ? sql`and r.cuisine = ${cuisine}` : sql``}
      ${pat ? sql`and (r.name ilike ${pat} or exists (select 1 from dishes m where m.restaurant_id = r.id and m.name ilike ${pat}))` : sql``}
    order by r.is_open desc, r.rating desc, r.id
  `);
  return rows;
}

/** Best-rated dish from each open restaurant in a city, top six. */
export async function popularDishes(city: string, cuisine?: string, q?: string): Promise<PopularDish[]> {
  const pat = like(q);
  const { rows } = await db.execute<PopularDish>(sql`
    select * from (
      select distinct on (r.id) d.id, d.name, d.veg_type as "vegType", d.price, d.rating,
             d.spice_level as "spiceLevel", d.prep_minutes as "prepMinutes", r.name as restaurant,
             d.jain_friendly as "jainFriendly", d.allergens
      from dishes d join restaurants r on r.id = d.restaurant_id
      where r.city = ${city} and r.is_open ${cuisine ? sql`and r.cuisine = ${cuisine}` : sql``}
        ${pat ? sql`and (d.name ilike ${pat} or r.name ilike ${pat})` : sql``}
      order by r.id, d.rating desc, d.id
    ) x order by x.rating desc, x.id limit 6
  `);
  return rows;
}

export async function cuisinesIn(city: string): Promise<{ cuisine: string; count: number }[]> {
  const { rows } = await db.execute<{ cuisine: string; count: number }>(sql`
    select cuisine, count(*)::int as count from restaurants where city = ${city} group by cuisine order by cuisine
  `);
  return rows;
}

export type MenuDish = PopularDish;
export type MenuRestaurant = Omit<BrowseRestaurant, "top" | "fromPrice" | "vegShare"> & { city: string };

/** One restaurant and its whole menu, best rated first. Null when the id is unknown. The description stays unselected. */
export async function restaurantMenu(id: string): Promise<{ restaurant: MenuRestaurant; dishes: MenuDish[] } | null> {
  const { rows: found } = await db.execute<MenuRestaurant>(sql`
    select id, name, cuisine, city, rating, open_hours as "openHours", is_open as "isOpen", price_band as "priceBand"
    from restaurants where id = ${id.toUpperCase()}
  `);
  if (!found[0]) return null;
  const { rows } = await db.execute<MenuDish>(sql`
    select d.id, d.name, d.veg_type as "vegType", d.price, d.rating, d.spice_level as "spiceLevel",
           d.prep_minutes as "prepMinutes", ${found[0].name} as restaurant, d.jain_friendly as "jainFriendly", d.allergens
    from dishes d where d.restaurant_id = ${found[0].id} order by d.rating desc, d.id
  `);
  return { restaurant: found[0], dishes: rows };
}
