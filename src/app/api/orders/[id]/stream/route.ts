// GET /api/orders/:id/stream — order status as Server-Sent Events.
// Sends the order whenever its status changes and closes when it is delivered or cancelled.
// The stream also closes after 50 seconds (serverless time limit); EventSource reconnects by itself.
import { userFromRequest } from "@/lib/auth/users";
import { CommerceError, ERROR_STATUS } from "@/lib/commerce/rules";
import { parse, TrackInput } from "@/lib/commerce/schemas";
import { trackOrder } from "@/lib/commerce/service";

export const maxDuration = 60;

const FINAL = ["DELIVERED", "CANCELLED"];

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await userFromRequest(req);
  if (!user) return Response.json({ error: "Unauthorized.", code: "UNAUTHORIZED" }, { status: 401 });

  let order: Awaited<ReturnType<typeof trackOrder>>;
  const { id } = await ctx.params;
  try {
    order = await trackOrder(user, parse(TrackInput, { order_id: id }).order_id);
  } catch (e) {
    if (e instanceof CommerceError) return Response.json(e, { status: ERROR_STATUS[e.code] });
    throw e;
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const until = Date.now() + 50_000;
      let sent = "";
      try {
        for (;;) {
          // A comment line keeps proxies from closing a quiet connection.
          controller.enqueue(encoder.encode(order.status === sent ? ": waiting\n\n" : `data: ${JSON.stringify(order)}\n\n`));
          sent = order.status;
          if (FINAL.includes(order.status) || Date.now() > until || req.signal.aborted) break;
          // ponytail: one small query every 3 seconds per open stream. Status is a function of time,
          // so this exists only to notice a cancel; push from cancelOrder if streams ever get many.
          await new Promise((r) => setTimeout(r, 3000));
          order = await trackOrder(user, order.id);
        }
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: { "content-type": "text/event-stream", "cache-control": "no-cache, no-transform", connection: "keep-alive" },
  });
}
