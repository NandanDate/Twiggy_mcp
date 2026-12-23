import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");

// Reuse the pool across hot reloads in dev and across invocations on a warm serverless instance.
const g = globalThis as unknown as { __twiggyPool?: Pool };
export const pool = (g.__twiggyPool ??= new Pool({ connectionString: process.env.DATABASE_URL, max: 5 }));

export const db = drizzle(pool, { schema });
export type Db = typeof db;
