// GET /api/cart — the caller's cart. DELETE /api/cart — empty it.
import { handle } from "@/lib/commerce/http";
import { clearCart, viewCart } from "@/lib/commerce/service";

export const GET = (req: Request) => handle(req, viewCart);
export const DELETE = (req: Request) => handle(req, clearCart);
