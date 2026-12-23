// POST /api/cart/items — body {dish_id, quantity?, set_quantity?, replace_cart?}. Diet and allergen rules are enforced here.
import { handle, jsonBody } from "@/lib/commerce/http";
import { AddToCartInput, parse } from "@/lib/commerce/schemas";
import { addToCart } from "@/lib/commerce/service";

export const POST = (req: Request) => handle(req, async (user) => addToCart(user, parse(AddToCartInput, await jsonBody(req))));
