// GET /api/profile, PUT /api/profile — the caller's own profile (bearer token or session cookie).
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import { toProfile, userFromRequest } from "@/lib/auth/users";
import { ProfileInput, withCoordinates } from "@/lib/profile";

const unauthorized = () =>
  Response.json({ error: "Unauthorized. Send a session cookie or Authorization: Bearer <token>." }, { status: 401 });

export async function GET(req: Request) {
  const user = await userFromRequest(req);
  return user ? Response.json(toProfile(user)) : unauthorized();
}

export async function PUT(req: Request) {
  const user = await userFromRequest(req);
  if (!user) return unauthorized();

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Body must be JSON." }, { status: 400 });
  }

  // Partial update: fields that are not sent keep their current value.
  const patch: Record<string, unknown> = typeof body === "object" && body !== null ? { ...body } : {};
  // Moving city without new coordinates means "use that city's centre", not the old pin.
  const keepPin = !("city" in patch);
  const profile = ProfileInput.safeParse({
    name: user.name ?? undefined,
    address: user.address,
    city: user.city,
    lat: keepPin ? user.lat : null,
    lng: keepPin ? user.lng : null,
    diet: user.diet,
    allergens: user.allergens,
    budget: user.budget,
    ...patch,
  });
  if (!profile.success) {
    return Response.json(
      {
        error: "Invalid profile.",
        details: profile.error.issues.map((i) => ({ field: i.path.join("."), message: i.message })),
      },
      { status: 400 },
    );
  }

  const [updated] = await db
    .update(users)
    .set(withCoordinates(profile.data))
    .where(eq(users.id, user.id))
    .returning();
  return Response.json(toProfile(updated));
}
