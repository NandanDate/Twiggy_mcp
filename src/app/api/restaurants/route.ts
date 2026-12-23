// GET /api/restaurants?query=&cuisine=&veg_only=&max_price=&min_rating=&max_eta_minutes=&min_spice=&max_spice=&exclude_allergens=a,b&city=&limit=
import { handle, queryInput } from "@/lib/commerce/http";
import { parse, SearchInput } from "@/lib/commerce/schemas";
import { searchRestaurants } from "@/lib/commerce/service";

export const GET = (req: Request) =>
  handle(req, (user) => searchRestaurants(user, parse(SearchInput, queryInput(req, ["exclude_allergens"]))));
