// Password hashing and bearer-token helpers. Node built-ins only; pure, unit-tested.
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const KEY_LEN = 64;

function derive(password: string, salt: Buffer, keyLen: number): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password, salt, keyLen, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

/** Returns `scrypt$<salt b64>$<key b64>`. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, KEY_LEN);
  return `scrypt$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string | null | undefined): Promise<boolean> {
  const [alg, salt, key] = (stored ?? "").split("$");
  if (alg !== "scrypt" || !salt || !key) return false;
  const expected = Buffer.from(key, "base64");
  const actual = await derive(password, Buffer.from(salt, "base64"), expected.length);
  return timingSafeEqual(expected, actual);
}

/** A new MCP bearer token. Shown to the user once; only its hash is stored. */
export const newToken = () => `twg_${randomBytes(32).toString("base64url")}`;

/** Tokens are 256 bits of randomness, so a fast unsalted hash is enough (unlike passwords). */
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export function bearerFrom(header: string | null | undefined): string | null {
  const m = /^Bearer\s+(\S+)$/i.exec(header?.trim() ?? "");
  return m ? m[1] : null;
}
