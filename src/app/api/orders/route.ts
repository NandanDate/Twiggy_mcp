// POST /api/orders — body {confirmation_id, acknowledged?}. GET /api/orders?limit= — the caller's order history.
import { handle, jsonBody, queryInput } from "@/lib/commerce/http";
import { HistoryInput, parse, PlaceOrderInput } from "@/lib/commerce/schemas";
import { listOrders, placeOrder } from "@/lib/commerce/service";

export const POST = (req: Request) =>
  handle(req, async (user) => placeOrder(user, parse(PlaceOrderInput, await jsonBody(req))), 201);
export const GET = (req: Request) => handle(req, (user) => listOrders(user, parse(HistoryInput, queryInput(req)).limit));
