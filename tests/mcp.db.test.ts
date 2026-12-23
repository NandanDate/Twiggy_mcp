// The MCP server through a real MCP client (in-memory transport). HTTP and auth are covered by scripts/mcp-smoke.ts.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { inArray } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { db, pool } from "@/db/client";
import { users } from "@/db/schema";
import { buildServer, TOOL_NAMES } from "@/lib/mcp/server";
import { CITIES } from "@/lib/profile";

const created: string[] = [];

async function client(over: Partial<typeof users.$inferInsert> = {}) {
  const [user] = await db.insert(users).values({ city: "Bengaluru", ...CITIES.Bengaluru, diet: "veg", allergens: ["peanut"], isEval: true, ...over }).returning();
  created.push(user.id);
  const [a, b] = InMemoryTransport.createLinkedPair();
  await buildServer(user).connect(a);
  const c = new Client({ name: "test", version: "1.0.0" });
  await c.connect(b);
  return c;
}

const json = (r: Awaited<ReturnType<Client["callTool"]>>) => JSON.parse((r.content as { text: string }[])[0].text);

describe.skipIf(!process.env.DATABASE_URL)("MCP server", () => {
  afterAll(async () => {
    if (created.length) await db.delete(users).where(inArray(users.id, created));
    await pool.end();
  });

  it("exposes exactly the eight contract tools, each with schemas", async () => {
    const { tools } = await (await client()).listTools();
    expect(tools.map((t) => t.name)).toEqual([
      "search_restaurants", "get_menu", "add_to_cart", "view_cart", "preview_order", "place_order", "track_order", "cancel_order",
    ]);
    expect(tools.map((t) => t.name)).toEqual([...TOOL_NAMES]);
    for (const t of tools) {
      expect(t.description, t.name).toBeTruthy();
      expect(t.inputSchema.type, t.name).toBe("object");
      expect(t.outputSchema, t.name).toBeTruthy();
    }
  });

  it("runs the dataset ids from the brief: get_menu R001, add_to_cart D0001", async () => {
    const c = await client();
    const menu = await c.callTool({ name: "get_menu", arguments: { restaurant_id: "R001" } });
    expect(menu.isError).toBeFalsy();
    expect(menu.structuredContent).toEqual(json(menu));
    expect(json(menu).dishes[0].id).toBe("D0001");
    const cart = await c.callTool({ name: "add_to_cart", arguments: { dish_id: "D0001" } });
    expect(json(cart)).toMatchObject({ item_count: 1, restaurant: { id: "R001" } });
  });

  it("returns typed errors with isError, a code and a hint", async () => {
    const c = await client();
    const place = await c.callTool({ name: "place_order", arguments: {} });
    expect(place.isError).toBe(true);
    expect(json(place)).toMatchObject({ code: "CONFIRMATION_REQUIRED", hint: expect.stringContaining("preview_order") });
    const missing = await c.callTool({ name: "get_menu", arguments: { restaurant_id: "R999" } });
    expect(json(missing).code).toBe("NOT_FOUND");
  });

  it("validates output against the declared schema on a full order", async () => {
    const c = await client({ diet: "nonveg", allergens: [] });
    for (const [name, args] of [
      ["search_restaurants", { query: "biryani", limit: 2 }],
      ["add_to_cart", { dish_id: "D0001", quantity: 2 }],
      ["view_cart", {}],
    ] as const) {
      expect((await c.callTool({ name, arguments: args })).isError, name).toBeFalsy();
    }
    const preview = json(await c.callTool({ name: "preview_order", arguments: {} }));
    const order = json(await c.callTool({ name: "place_order", arguments: { confirmation_id: preview.confirmation_id } }));
    expect(order.status).toBe("PLACED");
    expect(json(await c.callTool({ name: "track_order", arguments: {} })).id).toBe(order.id);
    expect(json(await c.callTool({ name: "cancel_order", arguments: { order_id: order.id } })).status).toBe("CANCELLED");
  });
});
