// POST /mcp — the Twiggy MCP server over Streamable HTTP. Stateless: one JSON response per request.
// Auth: Authorization: Bearer <token> (from the profile page or POST /api/eval/token). Cookies are not accepted here.
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { userFromBearer } from "@/lib/auth/users";
import { buildServer } from "@/lib/mcp/server";
import { rateLimit } from "@/lib/rate-limit";

// Bearer tokens only, never cookies, so any origin may call (needed by browser-based MCP clients).
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, content-type, accept, mcp-protocol-version, mcp-session-id, last-event-id",
  "Access-Control-Expose-Headers": "mcp-session-id, www-authenticate",
};

const rpcError = (status: number, message: string, headers: Record<string, string> = {}) =>
  Response.json({ jsonrpc: "2.0", error: { code: -32000, message }, id: null }, { status, headers: { ...CORS, ...headers } });

export async function POST(req: Request) {
  const user = await userFromBearer(req.headers.get("authorization"));
  if (!user) {
    return rpcError(401, "Unauthorized. Send Authorization: Bearer <token>.", { "WWW-Authenticate": 'Bearer realm="twiggy"' });
  }
  if (!rateLimit(`mcp:${user.id}`, 300, 60_000)) return rpcError(429, "Too many requests. Try again in a minute.");

  const server = buildServer(user);
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  const res = await transport.handleRequest(req);
  for (const [k, v] of Object.entries(CORS)) res.headers.set(k, v);
  return res;
}

export const OPTIONS = () => new Response(null, { status: 204, headers: CORS });

// No server-initiated stream and no sessions in stateless mode.
const notAllowed = () => rpcError(405, "Method not allowed. Use POST.", { Allow: "POST, OPTIONS" });
export { notAllowed as GET, notAllowed as DELETE };
