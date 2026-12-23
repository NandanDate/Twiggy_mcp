import { describe, expect, it } from "vitest";
import { bearerFrom, hashPassword, hashToken, newToken, verifyPassword } from "@/lib/auth/crypto";
import { rateLimit } from "@/lib/rate-limit";

describe("passwords", () => {
  it("verifies the right password and rejects a wrong one", async () => {
    const hash = await hashPassword("correct horse");
    expect(await verifyPassword("correct horse", hash)).toBe(true);
    expect(await verifyPassword("wrong horse", hash)).toBe(false);
  });

  it("salts: the same password hashes differently each time", async () => {
    expect(await hashPassword("same")).not.toBe(await hashPassword("same"));
  });

  it("rejects missing or malformed stored hashes", async () => {
    for (const stored of [null, undefined, "", "plain", "bcrypt$a$b", "scrypt$$"]) {
      expect(await verifyPassword("x", stored)).toBe(false);
    }
  });
});

describe("bearer tokens", () => {
  it("are unique, prefixed and stored only as a hash", () => {
    const a = newToken();
    const b = newToken();
    expect(a).toMatch(/^twg_[A-Za-z0-9_-]{43}$/);
    expect(a).not.toBe(b);
    expect(hashToken(a)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(a)).toBe(hashToken(a));
    expect(hashToken(a)).not.toContain(a);
  });

  it("parses only a well-formed Authorization header", () => {
    expect(bearerFrom("Bearer abc")).toBe("abc");
    expect(bearerFrom("bearer   abc ")).toBe("abc");
    for (const h of [null, undefined, "", "abc", "Basic abc", "Bearer", "Bearer a b"]) {
      expect(bearerFrom(h)).toBeNull();
    }
  });
});

describe("rate limit", () => {
  it("allows up to the limit inside the window, then recovers", () => {
    const key = `t-${Math.random()}`;
    expect([1, 2, 3].map((i) => rateLimit(key, 2, 1000, i))).toEqual([true, true, false]);
    expect(rateLimit(key, 2, 1000, 2000)).toBe(true);
  });
});
