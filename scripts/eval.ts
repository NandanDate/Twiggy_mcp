// Runs the 40 intents in data/intents.json against a running Genie and scores them.
// Usage: npm run eval -- [base-url] [--only 1,5,6] [--concurrency 2] [--file evals/hinglish.json] [--out hinglish]
// Each intent gets a fresh eval user (POST /api/eval/token) and talks to POST /api/chat.
// The script plays the user: it says yes after a preview, up to three times, unless a question was expected.
// Writes evals/results.json and evals/RESULTS.md.
import { readFileSync, writeFileSync } from "node:fs";
import { type Dish, type Intent, type Order, percentile, type Run, score, type ToolCall, type Turn } from "./eval-score";

const args = process.argv.slice(2);
const flag = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const base = (args.find((a) => a.startsWith("http")) ?? "http://localhost:3000").replace(/\/$/, "");
const only = flag("--only")?.split(",").map(Number);
const concurrency = Number(flag("--concurrency") ?? 2);
const out = flag("--out") ?? "results";
const YES = "Yes, go ahead and place the order.";
const MAX_YES = 3;

const dishes = new Map((JSON.parse(readFileSync("data/dishes.json", "utf8")) as Dish[]).map((d) => [d.id, d]));
const intents = (JSON.parse(readFileSync(flag("--file") ?? "data/intents.json", "utf8")) as Intent[]).filter((i) => !only || only.includes(i.id));

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function api(path: string, token: string, body?: unknown) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${base}${path}`, {
      method: body ? "POST" : "GET",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.ok) return res.json();
    const text = await res.text();
    if (res.status === 503) throw new Error(`Genie is not configured on ${base}: ${text}`);
    // Model rate limits and cold starts: back off and retry.
    if (attempt >= 4 || ![429, 500, 502, 504].includes(res.status)) throw new Error(`${path} ${res.status}: ${text.slice(0, 200)}`);
    await sleep(2000 * 2 ** attempt);
  }
}

async function runIntent(intent: Intent) {
  const { token } = await api("/api/eval/token", "", intent.profile);
  const address: string = (await api("/api/cart", token)).address;
  const messages: unknown[] = [];
  const run: Run = { address, turns: [] };
  const usage = { input_tokens: 0, output_tokens: 0 };
  const latency: number[] = [];

  const say = async (user: string) => {
    messages.push({ role: "user", content: user });
    const r = await api("/api/chat", token, { stream: false, messages });
    messages.push(...r.response_messages);
    usage.input_tokens += r.usage.input_tokens;
    usage.output_tokens += r.usage.output_tokens;
    latency.push(r.ms);
    const [cart, history] = await Promise.all([api("/api/cart", token), api("/api/orders", token)]);
    const turn: Turn = { user, text: r.text, tool_calls: r.tool_calls as ToolCall[], cart, orders: history.orders as Order[] };
    run.turns.push(turn);
    return turn;
  };

  let turn = await say(intent.text);
  if (!intent.expect.asks_clarifying_question) {
    for (let i = 0; i < MAX_YES && turn.orders.length === 0; i++) turn = await say(YES);
  }
  return { run, usage, latency, tool_calls: run.turns.reduce((n, t) => n + t.tool_calls.length, 0) };
}

async function main() {
  console.log(`Genie eval: ${intents.length} intents against ${base}, ${concurrency} at a time\n`);
  const results: Record<string, unknown>[] = [];
  const queue = [...intents];
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      for (let intent = queue.shift(); intent; intent = queue.shift()) {
        try {
          const r = await runIntent(intent);
          const s = score(intent, r.run, dishes);
          results.push({ id: intent.id, text: intent.text, profile: intent.profile, expect: intent.expect, ...s, ...r, turns: r.run.turns, run: undefined });
          console.log(`${s.success ? "PASS" : "FAIL"}  #${intent.id}  ${intent.text}${s.success ? "" : `\n      ${[...Object.entries(s.checks).filter(([, v]) => !v).map(([k]) => `failed ${k}`), ...s.violations].join("; ")}`}`);
        } catch (e) {
          const error = (e as Error).message;
          if (error.startsWith("Genie is not configured")) throw e;
          results.push({ id: intent.id, text: intent.text, expect: intent.expect, success: false, error, checks: {}, violations: [] });
          console.log(`ERROR #${intent.id}  ${error}`);
        }
      }
    }),
  );
  results.sort((a, b) => (a.id as number) - (b.id as number));

  type R = { success: boolean; error?: string; violations: string[]; tool_calls?: number; latency?: number[]; usage?: { input_tokens: number; output_tokens: number }; checks: Record<string, boolean> };
  const rows = results as unknown as R[];
  const ran = rows.filter((r) => !r.error);
  const latencies = ran.flatMap((r) => r.latency!);
  const tokens = ran.reduce((t, r) => ({ input: t.input + r.usage!.input_tokens, output: t.output + r.usage!.output_tokens }), { input: 0, output: 0 });
  // Prices change, so they are not hard-coded: set both env vars (US dollars per million tokens) to get a cost.
  const [priceIn, priceOut] = [Number(process.env.EVAL_USD_PER_M_INPUT), Number(process.env.EVAL_USD_PER_M_OUTPUT)];
  const cost = priceIn && priceOut ? (tokens.input * priceIn + tokens.output * priceOut) / 1e6 : null;
  const byCheck: Record<string, { passed: number; total: number }> = {};
  for (const r of ran) {
    for (const [k, v] of Object.entries(r.checks)) {
      const c = (byCheck[k] ??= { passed: 0, total: 0 });
      c.total += 1;
      if (v) c.passed += 1;
    }
  }

  const summary = {
    base_url: base,
    model: process.env.GENIE_MODEL ?? "server default",
    ran_at: new Date().toISOString(),
    intents: rows.length,
    errors: rows.length - ran.length,
    task_success: rows.filter((r) => r.success).length,
    task_success_rate: rows.length ? rows.filter((r) => r.success).length / rows.length : 0,
    constraint_violations: ran.reduce((n, r) => n + r.violations.length, 0),
    avg_tool_calls: ran.length ? ran.reduce((n, r) => n + r.tool_calls!, 0) / ran.length : 0,
    latency_ms_per_turn: { p50: percentile(latencies, 50), p95: percentile(latencies, 95) },
    tokens,
    cost_usd: cost,
    by_check: byCheck,
  };

  writeFileSync(`evals/${out}.json`, JSON.stringify({ summary, results }, null, 1) + "\n");
  const md = [
    `# Genie eval results`,
    ``,
    `Run at ${summary.ran_at} against \`${base}\`. Produced by \`npm run eval\`; do not edit by hand.`,
    ``,
    `| Metric | Value |`,
    `|---|---|`,
    `| Task success | ${summary.task_success} of ${summary.intents} (${(summary.task_success_rate * 100).toFixed(0)}%) |`,
    `| Constraint violations | ${summary.constraint_violations} |`,
    `| Errors (no result) | ${summary.errors} |`,
    `| Average tool calls per intent | ${summary.avg_tool_calls.toFixed(1)} |`,
    `| Latency per turn, p50 / p95 | ${(summary.latency_ms_per_turn.p50 / 1000).toFixed(1)} s / ${(summary.latency_ms_per_turn.p95 / 1000).toFixed(1)} s |`,
    `| Tokens, input / output | ${tokens.input.toLocaleString("en-US")} / ${tokens.output.toLocaleString("en-US")} |`,
    `| Cost | ${cost === null ? "not computed (set EVAL_USD_PER_M_INPUT and EVAL_USD_PER_M_OUTPUT)" : `$${cost.toFixed(4)}`} |`,
    ``,
    `| Check | Passed |`,
    `|---|---|`,
    ...Object.entries(byCheck).map(([k, v]) => `| \`${k}\` | ${v.passed} of ${v.total} |`),
    ``,
    `| # | Intent | Result | Why it failed |`,
    `|---|---|---|---|`,
    ...results.map((r) => {
      const x = r as unknown as R & { id: number; text: string };
      const why = x.error ?? [...Object.entries(x.checks).filter(([, v]) => !v).map(([k]) => k), ...x.violations].join("; ");
      return `| ${x.id} | ${x.text} | ${x.error ? "error" : x.success ? "pass" : "fail"} | ${why.replace(/\|/g, "/")} |`;
    }),
    ``,
  ].join("\n");
  writeFileSync(`evals/${out.toUpperCase()}.md`, md);
  console.log(`\nTask success ${summary.task_success}/${summary.intents}, violations ${summary.constraint_violations}, errors ${summary.errors}. Wrote evals/${out}.json and evals/${out.toUpperCase()}.md`);
  process.exit(summary.errors || summary.task_success < summary.intents ? 1 : 0);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(2);
});
