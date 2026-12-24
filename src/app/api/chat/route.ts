// POST /api/chat — one Genie turn.
// Browser: body {messages: UIMessage[]} from useChat, answered as a UI message stream.
// Headless (evals): body {stream: false, messages: ModelMessage[]}, answered as JSON with the tool trace.
import { convertToModelMessages, createUIMessageStreamResponse, type ModelMessage, toUIMessageStream, type UIMessage } from "ai";
import { userFromRequest } from "@/lib/auth/users";
import { GenieNotConfigured, runGenie, streamGenie } from "@/lib/genie/agent";
import { rateLimit } from "@/lib/rate-limit";

export const maxDuration = 60;

const MAX_HISTORY = 40;
const fail = (status: number, error: string) => Response.json({ error }, { status });

export async function POST(req: Request) {
  const user = await userFromRequest(req);
  if (!user) return fail(401, "Unauthorized. Log in, or send Authorization: Bearer <token>.");
  if (!rateLimit(`chat:${user.id}`, 30, 60_000)) return fail(429, "Too many messages. Try again in a minute.");

  let body: { messages?: unknown; stream?: boolean };
  try {
    body = await req.json();
  } catch {
    return fail(400, "Body must be JSON.");
  }
  if (!Array.isArray(body.messages) || body.messages.length === 0) return fail(400, "messages must be a non-empty array.");
  const recent = body.messages.slice(-MAX_HISTORY);

  try {
    if (body.stream === false) return Response.json(await runGenie(user, recent as ModelMessage[]));
    const result = await streamGenie(user, await convertToModelMessages(recent as UIMessage[]));
    return createUIMessageStreamResponse({ stream: toUIMessageStream({ stream: result.stream }) });
  } catch (e) {
    if (e instanceof GenieNotConfigured) return fail(503, "Genie is not switched on yet: the model key is missing on this server.");
    console.error(e);
    return fail(503, "Genie's model is busy or out of its free quota right now. You can still order from the cart, or try Genie again later.");
  }
}
