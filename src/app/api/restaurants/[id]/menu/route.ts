// GET /api/restaurants/:id/menu?allowed_only=true
import { handle, queryInput } from "@/lib/commerce/http";
import { MenuInput, parse } from "@/lib/commerce/schemas";
import { getMenu } from "@/lib/commerce/service";

export const GET = (req: Request, ctx: { params: Promise<{ id: string }> }) =>
  handle(req, async (user) => getMenu(user, parse(MenuInput, { ...queryInput(req), restaurant_id: (await ctx.params).id })));
