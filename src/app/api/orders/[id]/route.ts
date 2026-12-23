// GET /api/orders/:id — status and timeline. ":id" may be "latest".
import { handle } from "@/lib/commerce/http";
import { parse, TrackInput } from "@/lib/commerce/schemas";
import { trackOrder } from "@/lib/commerce/service";

export const GET = (req: Request, ctx: { params: Promise<{ id: string }> }) =>
  handle(req, async (user) => {
    const { id } = await ctx.params;
    return trackOrder(user, parse(TrackInput, id === "latest" ? {} : { order_id: id }).order_id);
  });
