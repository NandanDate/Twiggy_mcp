// POST /api/orders/preview — totals the cart and issues a confirmation id (5 minutes, single use).
import { handle } from "@/lib/commerce/http";
import { previewOrder } from "@/lib/commerce/service";

export const POST = (req: Request) => handle(req, previewOrder);
