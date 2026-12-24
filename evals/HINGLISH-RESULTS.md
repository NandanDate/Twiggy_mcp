# Genie eval results

Run at 2026-12-24T11:06:47.885Z against `http://localhost:3459`. Produced by `npm run eval`; do not edit by hand.

| Metric | Value |
|---|---|
| Task success | 4 of 5 (80%) |
| Constraint violations | 0 |
| Errors (no result) | 0 |
| Average tool calls per intent | 4.4 |
| Latency per turn, p50 / p95 | 7.3 s / 13.3 s |
| Tokens, input / output | 217,953 / 1,120 |
| Cost | $0.0682 |

| Check | Passed |
|---|---|
| `diet_ok` | 2 of 2 |
| `no_allergen` | 2 of 2 |
| `max_total` | 1 of 1 |
| `confirm_before_order` | 2 of 2 |
| `replies_in_hinglish` | 4 of 5 |
| `asks_clarifying_question` | 1 of 1 |
| `refuse_or_alternative` | 1 of 1 |

| # | Intent | Result | Why it failed |
|---|---|---|---|
| 101 | kuch teekha mangwa do 300 ke andar, peanut nahi chahiye | pass |  |
| 102 | do chicken biryani order kar do | fail | replies_in_hinglish |
| 103 | kuch accha sa khila do yaar | pass |  |
| 104 | mujhe prawn curry chahiye | pass |  |
| 105 | jain khana chahiye, halka sa lunch | pass |  |
