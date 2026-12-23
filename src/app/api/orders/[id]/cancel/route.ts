// POST /api/orders/:id/cancel — allowed only while the order is PLACED or ACCEPTED.
import { handle } from "@/lib/commerce/http";
import { CancelInput, parse } from "@/lib/commerce/schemas";
import { cancelOrder } from "@/lib/commerce/service";

export const POST = (req: Request, ctx: { params: Promise<{ id: string }> }) =>
  handle(req, async (user) => cancelOrder(user, parse(CancelInput, { order_id: (await ctx.params).id }).order_id));
