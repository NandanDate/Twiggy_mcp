// Glue between the commerce service and REST route handlers: auth, input decoding, typed errors.
import "server-only";
import { type User, userFromRequest } from "@/lib/auth/users";
import { CommerceError, ERROR_STATUS } from "./rules";

/** Runs a route for the authenticated caller and maps CommerceError to its HTTP status. */
export async function handle(req: Request, run: (user: User) => Promise<unknown>, status = 200): Promise<Response> {
  try {
    const user = await userFromRequest(req);
    if (!user) {
      throw new CommerceError("UNAUTHORIZED", "Unauthorized.", "Send a session cookie or Authorization: Bearer <token>.");
    }
    return Response.json(await run(user), { status });
  } catch (e) {
    if (e instanceof CommerceError) return Response.json(e, { status: ERROR_STATUS[e.code] });
    console.error(e);
    return Response.json({ error: "Internal error.", code: "INTERNAL" }, { status: 500 });
  }
}

/** JSON body, or {} when the body is empty. */
export async function jsonBody(req: Request): Promise<unknown> {
  const text = await req.text();
  if (!text.trim()) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new CommerceError("INVALID_INPUT", "Body must be JSON.", "Send a JSON object.");
  }
}

/** Query string as an object with numbers and booleans decoded, and the named keys split on commas. */
export function queryInput(req: Request, lists: string[] = []): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of new URL(req.url).searchParams) {
    if (value === "") continue;
    if (lists.includes(key)) out[key] = value.split(",").map((v) => v.trim()).filter(Boolean);
    else if (value === "true" || value === "false") out[key] = value === "true";
    else if (key !== "query" && key !== "city" && key !== "cuisine" && !Number.isNaN(Number(value))) out[key] = Number(value);
    else out[key] = value;
  }
  return out;
}
