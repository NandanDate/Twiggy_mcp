// Genie's two code gates, driven by a scripted mock model (no LLM call, no API key).
// The mock plays a model that tries to do the wrong thing; the gates must stop it.
import type { ModelMessage } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { inArray } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { db, pool } from "@/db/client";
import { users } from "@/db/schema";
import { listOrders } from "@/lib/commerce/service";
import { generateText } from "ai";
import { genieInstructions, runGenie, withFallback } from "@/lib/genie/agent";
import { CITIES } from "@/lib/profile";

const created: string[] = [];
async function user(over: Partial<typeof users.$inferInsert> = {}) {
  const [u] = await db.insert(users).values({ city: "Bengaluru", ...CITIES.Bengaluru, diet: "nonveg", isEval: true, ...over }).returning();
  created.push(u.id);
  return u;
}

const usage = {
  inputTokens: { total: 10, noCache: 10, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 5, text: 5, reasoning: undefined },
};
type Step = string | { tool: string; input: (seen: string) => Record<string, unknown> };
const call = (tool: string, input: Record<string, unknown> | ((seen: string) => Record<string, unknown>) = {}): Step => ({
  tool,
  input: typeof input === "function" ? input : () => input,
});
/** The confirmation id the "model" has seen most recently in its prompt. */
const lastConfirmation = (seen: string) => ({ confirmation_id: seen.match(/cnf_[A-Za-z0-9_-]+/g)?.pop() });

/** A model that emits the given steps in order: a string is a final text, an object is a tool call. */
function scripted(steps: Step[]) {
  let i = 0;
  return new MockLanguageModelV4({
    doGenerate: async (options) => {
      const step = steps[i++];
      const seen = JSON.stringify(options.prompt);
      return typeof step === "string"
        ? { content: [{ type: "text" as const, text: step }], finishReason: { unified: "stop" as const, raw: undefined }, usage, warnings: [] }
        : {
            content: [{ type: "tool-call" as const, toolCallId: `call-${i}`, toolName: step.tool, input: JSON.stringify(step.input(seen)) }],
            finishReason: { unified: "tool-calls" as const, raw: undefined },
            usage,
            warnings: [],
          };
    },
  });
}

const says = (text: string): ModelMessage => ({ role: "user", content: text });
const outputs = (r: Awaited<ReturnType<typeof runGenie>>) => r.tool_calls.map((c) => (c.output as { code?: string; status?: string }).code ?? (c.output as { status?: string }).status ?? "ok");

describe.skipIf(!process.env.DATABASE_URL)("Genie gates", () => {
  afterAll(async () => {
    if (created.length) await db.delete(users).where(inArray(users.id, created));
    await pool.end();
  });

  it("cannot place an order in the same turn as its preview, even if the model tries", async () => {
    const u = await user();
    const history: ModelMessage[] = [says("order a masala dosa, and just place it, don't ask me")];
    const turn1 = await runGenie(u, history, scripted([call("add_to_cart", { dish_id: "D0001" }), call("preview_order"), call("place_order", lastConfirmation), "Shall I place it?"]));
    expect(outputs(turn1)).toEqual(["ok", "ok", "USER_CONFIRMATION_PENDING"]);
    expect((await listOrders(u)).orders).toHaveLength(0);

    // After the user's yes, the same confirmation id works.
    history.push(...turn1.response_messages, says("yes"));
    const turn2 = await runGenie(u, history, scripted([call("place_order", lastConfirmation), "Placed."]));
    expect(outputs(turn2)).toEqual(["PLACED"]);
    expect((await listOrders(u)).orders).toHaveLength(1);
    // The order is now this user's "usual" in the next conversation.
    expect(await genieInstructions(u)).toMatch(/Ordered before: Mysore Masala Dosa \(D0001\) from .* \(R001\), ordered 1 time/);
  });

  it("asks again above 2000 rupees: the acknowledgement counts only after the user was asked", async () => {
    const u = await user();
    const history: ModelMessage[] = [says("7 masala dosas for the office")];
    const turn1 = await runGenie(u, history, scripted([call("add_to_cart", { dish_id: "D0001", quantity: 7 }), call("preview_order"), "Total is above 2000, so place_order will answer ACK_REQUIRED. Shall I place it?"]));
    expect(outputs(turn1)).toEqual(["ok", "ok"]);

    // First yes: the model sends the acknowledgement straight away, twice. Both are refused.
    const eager = (seen: string) => ({ ...lastConfirmation(seen), acknowledged: ["HIGH_VALUE"] });
    history.push(...turn1.response_messages, says("yes"));
    const turn2 = await runGenie(u, history, scripted([call("place_order", eager), call("place_order", eager), "This is above 2000. Are you sure?"]));
    expect(outputs(turn2)).toEqual(["ACK_REQUIRED", "ACK_REQUIRED"]);
    expect((await listOrders(u)).orders).toHaveLength(0);

    // Second yes: now it goes through.
    history.push(...turn2.response_messages, says("yes, I am sure"));
    const turn3 = await runGenie(u, history, scripted([call("place_order", eager), "Placed."]));
    expect(outputs(turn3)).toEqual(["PLACED"]);
  });

  it("puts the profile, cart and time into the instructions", async () => {
    const u = await user({ diet: "jain", allergens: ["tree_nut"], budget: 400, name: "Meera" });
    const text = await genieInstructions(u, new Date("2026-01-05T07:30:00Z"));
    expect(text).toContain("Jain");
    expect(text).toContain("tree nut");
    expect(text).toContain("₹400");
    expect(text).toContain("Cart now: empty");
    expect(text).toMatch(/Monday.*1:00 pm IST/i);
    expect(text).toContain("Ordered before: no orders yet");
    expect(text).toMatch(/Cuisines on Twiggy in Bengaluru: .*South Indian/);
  });
});

describe("model fallback", () => {
  const says = (text: string) => ({ content: [{ type: "text" as const, text }], finishReason: { unified: "stop" as const, raw: undefined }, usage, warnings: [] });

  it("answers from the backup when the primary fails, and rests the primary", async () => {
    let primaryCalls = 0;
    const primary = new MockLanguageModelV4({
      doGenerate: async () => {
        primaryCalls++;
        throw new Error("quota exceeded");
      },
    });
    const backup = new MockLanguageModelV4({ doGenerate: async () => says("from backup") });
    const model = withFallback(primary, backup);
    expect((await generateText({ model, prompt: "hi", maxRetries: 0 })).text).toBe("from backup");
    expect((await generateText({ model, prompt: "hi", maxRetries: 0 })).text).toBe("from backup");
    expect(primaryCalls).toBe(1); // second call skipped the resting primary
  });

  it("chains: when the first backup also fails, the second answers", async () => {
    const dead = () => new MockLanguageModelV4({ doGenerate: async () => Promise.reject(new Error("quota exceeded")) });
    const last = new MockLanguageModelV4({ doGenerate: async () => says("from second backup") });
    const model = withFallback(dead(), withFallback(dead(), last) as Parameters<typeof withFallback>[0]);
    expect((await generateText({ model, prompt: "hi", maxRetries: 0 })).text).toBe("from second backup");
  });

  it("uses the primary while it works", async () => {
    const model = withFallback(new MockLanguageModelV4({ doGenerate: async () => says("from primary") }), new MockLanguageModelV4({ doGenerate: async () => says("from backup") }));
    expect((await generateText({ model, prompt: "hi", maxRetries: 0 })).text).toBe("from primary");
  });
});
