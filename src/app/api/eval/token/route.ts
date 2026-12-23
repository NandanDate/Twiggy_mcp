// POST /api/eval/token — contract fixed by the brief.
// Body: {"diet": "veg" | "jain" | "eggetarian" | "nonveg", "allergens": [...], "city": "...", "budget": 500}
// Creates a fresh user with that profile and returns {"token": "..."}, usable as the MCP bearer token.
import { db } from "@/db/client";
import { users } from "@/db/schema";
import { issueToken } from "@/lib/auth/users";
import { EvalProfile, withCoordinates } from "@/lib/profile";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(req: Request) {
  // Open by contract (the automated tests send no credentials), so it is rate-limited.
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  if (!rateLimit(`eval-token:${ip}`, 120, 60_000)) {
    return Response.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Body must be JSON." }, { status: 400 });
  }

  const profile = EvalProfile.safeParse(body);
  if (!profile.success) {
    return Response.json(
      {
        error: "Invalid profile.",
        details: profile.error.issues.map((i) => ({ field: i.path.join("."), message: i.message })),
      },
      { status: 400 },
    );
  }

  const { address, ...rest } = profile.data;
  const [user] = await db
    .insert(users)
    .values({
      ...withCoordinates(rest),
      address: address ?? `${rest.city} city centre`,
      isEval: true,
    })
    .returning({ id: users.id });

  return Response.json({ token: await issueToken(user.id, "eval") });
}
