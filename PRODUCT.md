# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two audiences, equal weight (confirmed):

- A hungry person in one of six Indian cities (Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, Pune) ordering a meal, often on a phone, who has a diet (vegetarian, non-vegetarian, Jain, eggetarian), possibly allergens, and a budget.
- A hackathon judge on a laptop evaluating whether the agent orders correctly and safely: they inspect tool calls, cart contents, confirmations and order status.

## Product Purpose

Twiggy Genie lets a person order food in plain language, either in Twiggy's own chat (Genie) or from any MCP-capable assistant (Claude, ChatGPT, Gemini, Cursor). Success: the right dish is ordered, the user's diet, allergens and budget are never broken, and nothing is ordered without an explicit yes.

## Positioning

The safety rules live in code, not in the prompt. A confirmation id from a preview is required to place an order; allergen and diet checks run inside the cart; instructions hidden in restaurant data are ignored. The same tools serve Twiggy's chat and outside assistants.

## Operating Context

- Catalogue: 120 restaurants, 3,000 dishes with cuisine, veg type, Jain-friendly flag, spice level 0–5, allergens, price in rupees, prep minutes, rating.
- Order lifecycle: PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED.
- Surfaces: home with photo listings, restaurant menu page, cart and manual checkout, Genie chat with visible tool-call trace and live cart panel, orders with live tracking, group order page, sign up, log in, profile (food rules and MCP access tokens).
- MCP tools: search_restaurants, get_menu, add_to_cart, view_cart, preview_order, place_order, track_order, cancel_order.

## Capabilities and Constraints

- Next.js 16 App Router, Tailwind 4, server actions. Form field names, ids and actions are fixed.
- Prices in ₹, whole rupees. Delivery time in minutes.
- Seven dataset allergens: dairy, gluten, soy, peanut, tree nut, egg, shellfish; free-text others allowed.
- An order above ₹2,000 or above the user's budget needs a second confirmation.
- Not built yet: search, cart, orders, chat. No food photography exists in the dataset.

## Brand Commitments

- Name: Twiggy Genie (Twiggy is the delivery app, Genie is its agent). Fixed.
- Colours, logo mark and typefaces are free to design (confirmed).
- A polished result must not read as: a generic SaaS dashboard, cute or cartoon, or a dark hacker terminal (confirmed).
- Look (confirmed 2026-12-23, replaces the earlier bordered direction): modern red and white theme, soft rounded cards, colour and animation; split-screen sign-in with an illustrated panel; app layout with sidebar, banner, category tiles, dish cards and an order panel.
- Standing preference (confirmed): familiar food-delivery conventions, but its own identity; not a copy of Swiggy, Zomato, Zepto, Blinkit or Uber Eats.

## Evidence on Hand

- Real dataset in `data/` (restaurants, dishes, 40 sample intents).
- No photos, no logo, no customer quotes, no usage numbers. None may be invented.

## Product Principles

1. Show the proof: constraints, tool calls and confirmations are visible, not hidden behind friendliness.
2. Nothing irreversible without a clear yes.
3. The user's diet and allergens are facts the interface states plainly and never contradicts.
4. One system from phone to laptop; the judge and the diner see the same truth at different densities.

## Accessibility & Inclusion

WCAG AA contrast, full keyboard use, visible focus, labels on every control, no information carried by colour alone (veg and non-veg marks carry a shape as well as a colour).
