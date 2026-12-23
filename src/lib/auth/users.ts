// Data access for users and API tokens. Every function is scoped to one user id.
import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { apiTokens, users } from "@/db/schema";
import { bearerFrom, hashToken, newToken } from "./crypto";
import { sessionUserId } from "./session";

export type User = typeof users.$inferSelect;
/** What leaves the server: never the password hash. */
export type Profile = Omit<User, "passwordHash">;

export function toProfile(user: User): Profile {
  const { passwordHash: _omit, ...profile } = user;
  void _omit;
  return profile;
}

export async function userById(id: string): Promise<User | null> {
  const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return user ?? null;
}

export async function userByEmail(email: string): Promise<User | null> {
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  return user ?? null;
}

/** Logged-in user from the session cookie (pages and server actions). */
export async function sessionUser(): Promise<User | null> {
  const id = await sessionUserId();
  return id ? userById(id) : null;
}

export async function requireSessionUser(): Promise<User> {
  return (await sessionUser()) ?? redirect("/login");
}

/** User owning a bearer token (MCP and REST). Null for a missing, malformed or revoked token. */
export async function userFromBearer(authorization: string | null): Promise<User | null> {
  const token = bearerFrom(authorization);
  if (!token) return null;
  const [row] = await db
    .update(apiTokens)
    .set({ lastUsedAt: new Date() })
    .where(eq(apiTokens.tokenHash, hashToken(token)))
    .returning({ userId: apiTokens.userId });
  return row ? userById(row.userId) : null;
}

/** REST routes accept either a bearer token or the session cookie. */
export async function userFromRequest(req: Request): Promise<User | null> {
  const authorization = req.headers.get("authorization");
  return authorization ? userFromBearer(authorization) : sessionUser();
}

/** Creates a token and returns it in the clear. This is the only time it is available. */
export async function issueToken(userId: string, label = ""): Promise<string> {
  const token = newToken();
  await db.insert(apiTokens).values({ userId, tokenHash: hashToken(token), label });
  return token;
}

export function listTokens(userId: string) {
  return db
    .select({
      id: apiTokens.id,
      label: apiTokens.label,
      createdAt: apiTokens.createdAt,
      lastUsedAt: apiTokens.lastUsedAt,
    })
    .from(apiTokens)
    .where(eq(apiTokens.userId, userId))
    .orderBy(desc(apiTokens.createdAt));
}

/** The user id is part of the WHERE clause, so one user cannot revoke another's token. */
export async function revokeToken(userId: string, tokenId: string) {
  await db.delete(apiTokens).where(and(eq(apiTokens.id, tokenId), eq(apiTokens.userId, userId)));
}
