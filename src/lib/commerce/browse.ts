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

/**
 * Restaurants in a city, open ones first, best rated first.
 * The free-text `description` column is deliberately not selected: it is untrusted data.
 */
export async function restaurantsIn(city: string, cuisine?: string): Promise<BrowseRestaurant[]> {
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
    order by r.is_open desc, r.rating desc, r.id
  `);
  return rows;
}

export async function cuisinesIn(city: string): Promise<{ cuisine: string; count: number }[]> {
  const { rows } = await db.execute<{ cuisine: string; count: number }>(sql`
    select cuisine, count(*)::int as count from restaurants where city = ${city} group by cuisine order by cuisine
  `);
  return rows;
}
