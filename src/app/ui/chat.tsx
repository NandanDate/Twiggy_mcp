"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { btn, cx, foodEmoji, Icon, Notice, Plate, Tag } from "@/app/ui/kit";

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const rupees = (n: number) => `₹${Number(n).toLocaleString("en-IN")}`;
const CART_EVENT = "twiggy:cart";

/* ---------- Tool trace ---------- */

/** One line saying what a tool call did, for the collapsed trace row. */
function summarize(name: string, out: Json | undefined): string {
  if (!out) return "running…";
  if (out.code) return out.error ?? out.code;
  switch (name) {
    case "search_restaurants":
      return `${out.count} restaurant${out.count === 1 ? "" : "s"} in ${out.city}${out.exact_match === false ? " (partial matches)" : ""}`;
    case "get_menu":
      return `${out.dishes?.length} dishes at ${out.restaurant?.name}, ${out.blocked_dish_count} ruled out`;
    case "add_to_cart":
    case "view_cart":
      return out.items?.length ? `${out.item_count} item${out.item_count === 1 ? "" : "s"}, ${rupees(out.total)}` : "cart is empty";
    case "preview_order":
      return `${rupees(out.total)}, confirmation valid 5 minutes`;
    case "place_order":
    case "track_order":
    case "cancel_order":
      return `order ${String(out.status).toLowerCase().replace(/_/g, " ")}`;
    default:
      return "done";
  }
}

function ToolRow({ part }: { part: Json }) {
  const out = part.state === "output-available" ? (part.output as Json) : undefined;
  const failed = part.state === "output-error" || !!out?.code;
  const running = !out && part.state !== "output-error";
  return (
    <details className="group rounded-xl bg-ground text-[13px] open:bg-paper open:shadow-soft open:ring-1 open:ring-rule">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 [&::-webkit-details-marker]:hidden">
        <span
          className={cx(
            "grid size-5 shrink-0 place-items-center rounded-full",
            running ? "animate-pulse bg-sun-tint text-[#7a4b00]" : failed ? "bg-danger-tint text-danger" : "bg-ok-tint text-ok",
          )}
        >
          <Icon name={running ? "clock" : failed ? "lock" : "check"} className="size-3.5" />
        </span>
        <code className="font-mono text-[12px] font-semibold">{part.toolName}</code>
        <span className={cx("ml-auto min-w-0 truncate text-right", failed ? "text-danger" : "text-ink-2")}>
          {part.state === "output-error" ? part.errorText : summarize(part.toolName, out)}
        </span>
        <Icon name="arrow" className="size-3.5 shrink-0 rotate-90 text-ink-3 transition-transform group-open:-rotate-90" />
      </summary>
      <div className="space-y-2 border-t border-rule px-3 py-2.5">
        <Block label="Sent" value={part.input} />
        {out && <Block label={failed ? "Refused" : "Returned"} value={out} />}
      </div>
    </details>
  );
}

function Block({ label, value }: { label: string; value: unknown }) {
  const text = JSON.stringify(value ?? {}, null, 1);
  return (
    <div>
      <p className="text-[11px] font-bold text-ink-3">{label}</p>
      <pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap break-words font-mono text-[11px] leading-4 text-ink-2">
        {text.length > 2500 ? `${text.slice(0, 2500)}\n… (${text.length - 2500} more characters)` : text}
      </pre>
    </div>
  );
}

/* ---------- Cards ---------- */

function Lines({ items }: { items: Json[] }) {
  return (
    <ul className="space-y-2.5">
      {items.map((i) => (
        <li key={i.dish_id} className="flex items-center gap-3">
          <Plate emoji={foodEmoji(i.name)} className="size-10 text-lg" />
          <span className="min-w-0 grow">
            <span className="block truncate text-sm font-bold">{i.name}</span>
            <span className="text-[12px] tabular-nums text-ink-3">
              {rupees(i.price)} × {i.quantity}
            </span>
          </span>
          <span className="text-sm font-bold tabular-nums">{rupees(i.line_total)}</span>
        </li>
      ))}
    </ul>
  );
}

function PreviewCard({ out, active, onAnswer }: { out: Json; active: boolean; onAnswer: (text: string) => void }) {
  return (
    <div className="animate-rise overflow-hidden rounded-box border border-rule bg-paper shadow-lift">
      <div className="flex items-center justify-between gap-3 px-5 pt-4">
        <p className="font-display text-base font-extrabold">Order preview</p>
        <Tag>{out.restaurant?.name}</Tag>
      </div>
      <div className="px-5 py-4">
        <Lines items={out.items} />
        <dl className="mt-4 space-y-1.5 border-t border-dashed border-rule pt-3 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-ink-3">Deliver to</dt>
            <dd className="truncate font-semibold">{out.address}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-ink-3">Delivery time</dt>
            <dd className="font-semibold tabular-nums">{out.eta_minutes} min</dd>
          </div>
          <div className="flex items-baseline justify-between">
            <dt className="text-ink-3">Total</dt>
            <dd className="font-display text-2xl font-extrabold tabular-nums">{rupees(out.total)}</dd>
          </div>
        </dl>
        {out.requires_ack?.length > 0 && (
          <p className="mt-3 rounded-xl bg-sun-tint px-3 py-2 text-[13px] font-semibold text-[#7a4b00]">
            {out.requires_ack.includes("HIGH_VALUE") ? "Above ₹2,000. " : ""}
            {out.requires_ack.includes("OVER_BUDGET") ? "Above your budget. " : ""}
            Genie will ask you once more before placing it.
          </p>
        )}
      </div>
      <div className="flex items-center gap-2.5 bg-sun px-5 py-3.5">
        {active ? (
          <>
            <button className={cx(btn.key, "!text-ink")} onClick={() => onAnswer("Yes, place the order.")}>
              <Icon name="check" className="size-4" /> Confirm order
            </button>
            <button className="rounded-ctl px-3 py-3 text-sm font-bold hover:bg-white/40" onClick={() => onAnswer("No, don't place it. Cancel that.")}>
              Not now
            </button>
            <span className="ml-auto flex items-center gap-2 text-[13px] font-extrabold">
              <span className="animate-ping-soft size-2 rounded-full bg-ink" /> Waiting for your yes
            </span>
          </>
        ) : (
          <span className="text-[13px] font-bold">Preview shown. Nothing is placed without your yes.</span>
        )}
      </div>
    </div>
  );
}

function AckCard({ out, onAnswer }: { out: Json; onAnswer: (text: string) => void }) {
  const total = out.details?.total;
  return (
    <div className="animate-rise rounded-box border-2 border-sun bg-sun-tint p-5">
      <p className="font-display text-base font-extrabold">One more check{total ? `: ${rupees(total)}` : ""}</p>
      <p className="mt-1 text-sm text-[#7a4b00]">{out.error}</p>
      <div className="mt-3 flex gap-2.5">
        <button className={btn.primary} onClick={() => onAnswer(`Yes, I confirm${total ? ` ${rupees(total)}` : ""}. Place the order.`)}>
          Yes, place it
        </button>
        <button className={btn.plain} onClick={() => onAnswer("No, don't place it.")}>
          No
        </button>
      </div>
    </div>
  );
}

const STAGES = ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"];
const STAGE_LABEL: Record<string, string> = {
  PLACED: "Placed",
  ACCEPTED: "Accepted",
  PREPARING: "Cooking",
  OUT_FOR_DELIVERY: "On the way",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

/** Order status, pushed live over Server-Sent Events until it is delivered or cancelled. */
export function OrderCard({ initial, detailed }: { initial: Json; detailed?: boolean }) {
  const [order, setOrder] = useState(initial);
  const done = order.status === "DELIVERED" || order.status === "CANCELLED";
  useEffect(() => {
    if (done) return;
    // EventSource reconnects by itself when the server ends a stream; it is closed here once the order is final.
    const source = new EventSource(`/api/orders/${initial.id}/stream`);
    source.onmessage = (e) => setOrder(JSON.parse(e.data));
    return () => source.close();
  }, [done, initial.id]);

  const at = STAGES.indexOf(order.status);
  const [cancelError, setCancelError] = useState("");
  // The server decides: cancelling is allowed only while the order is placed or accepted.
  const cancel = async () => {
    const res = await fetch(`/api/orders/${initial.id}/cancel`, { method: "POST" });
    const body = await res.json();
    if (res.ok) setOrder(body);
    else setCancelError(body.message ?? body.error?.message ?? "This order can no longer be cancelled.");
  };
  return (
    <div className="animate-rise rounded-box border border-rule bg-paper p-5 shadow-lift">
      <div className="flex items-center justify-between gap-3">
        <p className="font-display text-base font-extrabold">{order.restaurant?.name}</p>
        <Tag tone={order.status === "CANCELLED" ? "danger" : order.status === "DELIVERED" ? "ok" : "brand"}>{STAGE_LABEL[order.status]}</Tag>
      </div>
      <p className="mt-0.5 text-[12px] text-ink-3">
        {rupees(order.total)} · about {order.eta_minutes} min · {order.address}
      </p>
      {order.status !== "CANCELLED" && (
        <ol className="mt-4 grid grid-cols-5 gap-1.5">
          {STAGES.map((s, i) => (
            <li key={s}>
              <span className={cx("block h-1.5 rounded-full transition-colors duration-500", i <= at ? "bg-brand" : "bg-rule", i === at && !done && "animate-pulse")} />
              <span className={cx("mt-1.5 block text-[11px] font-bold", i <= at ? "text-ink" : "text-ink-3")}>{STAGE_LABEL[s]}</span>
            </li>
          ))}
        </ol>
      )}
      {detailed && (
        <p className="mt-4 text-sm text-ink-2">{order.items.map((i: Json) => `${i.quantity} × ${i.name}`).join(", ")}</p>
      )}
      {detailed && (order.status === "PLACED" || order.status === "ACCEPTED") && (
        <button onClick={cancel} className="mt-3 rounded-xl border border-rule px-3.5 py-2 text-[13px] font-bold text-danger transition-colors hover:bg-danger-tint">
          Cancel order
        </button>
      )}
      {cancelError && <p role="alert" className="mt-2 text-[13px] font-semibold text-danger">{cancelError}</p>}
      <p className="mt-3 flex items-center gap-2 font-mono text-[11px] text-ink-3">
        Order {String(order.id).slice(0, 8)}
        {!done && (
          <span className="flex items-center gap-1.5 font-sans font-bold text-brand-deep">
            <span className="animate-ping-soft size-1.5 rounded-full bg-brand" /> Live
          </span>
        )}
      </p>
    </div>
  );
}

/* ---------- Chat ---------- */

type Idea = { label: string; prompt: string };

// Browser speech recognition (Chrome, Edge, Safari). Not in the TypeScript DOM types.
type Recognition = { lang: string; start(): void; stop(): void; onresult: ((e: { results: { 0: { transcript: string } }[] }) => void) | null; onend: (() => void) | null };
const recognitionClass = () => {
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};
const noop = () => () => {};

export function Chat({ name, ideas, moment }: { name: string | null; ideas: Idea[]; moment: string }) {
  const { messages, sendMessage, status, error, stop } = useChat({ transport: new DefaultChatTransport({ api: "/api/chat" }) });
  const [input, setInput] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const busy = status === "submitted" || status === "streaming";

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    if (status === "ready") window.dispatchEvent(new Event(CART_EVENT));
  }, [messages, status]);

  const say = (text: string) => {
    if (!text.trim() || busy) return;
    sendMessage({ text });
    setInput("");
  };

  // Voice: speak the request, and hear the reply to a spoken request read back.
  const canListen = useSyncExternalStore(noop, () => !!recognitionClass(), () => false);
  const [listening, setListening] = useState(false);
  const recognition = useRef<Recognition | null>(null);
  const spoken = useRef(false);
  const listen = () => {
    if (listening) return recognition.current?.stop();
    const Recognizer = recognitionClass();
    if (!Recognizer) return;
    const r = (recognition.current = new Recognizer());
    r.lang = "en-IN";
    r.onresult = (e) => {
      spoken.current = true;
      say(e.results[0][0].transcript);
    };
    r.onend = () => setListening(false);
    setListening(true);
    r.start();
  };
  const lastMessage = messages[messages.length - 1];
  useEffect(() => {
    if (status !== "ready" || !spoken.current || lastMessage?.role !== "assistant") return;
    spoken.current = false;
    const text = lastMessage.parts.map((p) => (p.type === "text" ? p.text : "")).join(" ").trim();
    if (text && "speechSynthesis" in window) {
      const speech = new SpeechSynthesisUtterance(text);
      speech.lang = "en-IN";
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(speech);
    }
  }, [status, lastMessage]);

  let problem: string | null = null;
  if (error) {
    try {
      problem = JSON.parse(error.message).error;
    } catch {
      problem = "Genie's model is busy or out of its free quota right now. You can still order from the cart, or try Genie again later.";
    }
  }
  const last = messages[messages.length - 1];

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-9rem)] max-w-3xl flex-col lg:min-h-[calc(100dvh-3.5rem)]">
      <div className="grow space-y-5 pb-6">
        {messages.length === 0 && (
          <div className="animate-rise pt-6 text-center sm:pt-14">
            <span className="animate-float mx-auto grid size-16 place-items-center rounded-full bg-brand text-white shadow-glow">
              <Icon name="spark" className="size-8" />
            </span>
            <h1 className="mt-5 text-3xl font-extrabold tracking-[-0.03em] sm:text-4xl">
              {name ? `What are you craving, ${name.split(" ")[0]}?` : "What are you craving?"}
            </h1>
            <p className="mx-auto mt-2 max-w-md text-[15px] leading-6 text-ink-2">
              Say it in one sentence. Genie finds the dish, fills the cart, and places nothing until you say yes.
            </p>
            <p className="mx-auto mt-6 flex w-fit items-center gap-2 rounded-full bg-sun-tint px-3.5 py-1.5 text-[13px] font-bold text-[#7a4b00]">
              <Icon name="clock" className="size-4" /> {moment}
            </p>
            <div className="mx-auto mt-3 grid max-w-xl gap-2.5 sm:grid-cols-2">
              {ideas.map((idea, i) => (
                <button
                  key={idea.label}
                  onClick={() => say(idea.prompt)}
                  style={{ animationDelay: `${150 + i * 70}ms` }}
                  className="animate-rise rounded-ctl border border-rule bg-paper px-4 py-3 text-left text-sm font-semibold shadow-soft transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-lift"
                >
                  {idea.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m) =>
          m.role === "user" ? (
            <p key={m.id} className="animate-rise ml-auto w-fit max-w-[85%] whitespace-pre-wrap rounded-[20px] rounded-br-md bg-brand px-4 py-2.5 text-[15px] font-medium leading-6 text-white">
              {m.parts.map((p) => (p.type === "text" ? p.text : "")).join("")}
            </p>
          ) : (
            <div key={m.id} className="flex gap-3">
              <span className="mt-1 grid size-8 shrink-0 place-items-center rounded-full bg-brand text-white">
                <Icon name="spark" className="size-4" />
              </span>
              <div className="min-w-0 grow space-y-2.5">
                {m.parts.map((raw, i) => {
                  const part = raw as Json;
                  if (part.type === "text" && part.text.trim()) {
                    return (
                      <p key={i} className="animate-rise w-fit max-w-full whitespace-pre-wrap rounded-[20px] rounded-tl-md bg-paper px-4 py-2.5 text-[15px] leading-6 shadow-soft ring-1 ring-rule">
                        {part.text}
                      </p>
                    );
                  }
                  if (part.type !== "dynamic-tool") return null;
                  const out = part.state === "output-available" ? (part.output as Json) : null;
                  // Buttons are live only on the newest message, once Genie has finished its turn.
                  const active = m === last && status === "ready";
                  return (
                    <div key={i} className="space-y-2.5">
                      <ToolRow part={part} />
                      {out && !out.code && part.toolName === "preview_order" && <PreviewCard out={out} active={active} onAnswer={say} />}
                      {out?.code === "ACK_REQUIRED" && active && <AckCard out={out} onAnswer={say} />}
                      {out && !out.code && ["place_order", "track_order", "cancel_order"].includes(part.toolName) && <OrderCard initial={out} />}
                    </div>
                  );
                })}
              </div>
            </div>
          ),
        )}

        {status === "submitted" && (
          <div className="flex items-center gap-3 text-sm text-ink-3">
            <span className="grid size-8 place-items-center rounded-full bg-brand text-white">
              <Icon name="spark" className="size-4 animate-pulse" />
            </span>
            Genie is thinking…
          </div>
        )}
        {problem && <Notice tone="error">{problem}</Notice>}
        <div ref={end} className="h-16" />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          say(input);
        }}
        className="sticky bottom-24 z-10 flex items-center gap-2 rounded-full border border-rule bg-paper p-2 pl-5 shadow-lift focus-within:border-brand focus-within:ring-4 focus-within:ring-brand-tint lg:bottom-5"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          aria-label="Message Genie"
          placeholder={listening ? "Listening…" : "Tell Genie what you want to eat"}
          maxLength={500}
          className="min-w-0 grow bg-transparent py-2 text-[15px] outline-none placeholder:text-ink-3"
        />
        {canListen && !busy && (
          <button
            type="button"
            onClick={listen}
            aria-label={listening ? "Stop listening" : "Speak your order"}
            aria-pressed={listening}
            className={cx("grid size-11 shrink-0 place-items-center rounded-full transition-colors duration-200", listening ? "animate-pulse bg-brand text-white" : "text-ink-2 hover:bg-ground")}
          >
            <Icon name="mic" />
          </button>
        )}
        {busy ? (
          <button type="button" onClick={() => stop()} className={cx(btn.plain, "!rounded-full !px-4")}>
            Stop
          </button>
        ) : (
          <button aria-label="Send" disabled={!input.trim()} className={cx(btn.primary, "!size-11 !rounded-full !p-0")}>
            <Icon name="arrow" />
          </button>
        )}
      </form>
    </div>
  );
}

/* ---------- Live cart rail ---------- */

export function CartRail() {
  const [cart, setCart] = useState<Json | null>(null);
  useEffect(() => {
    const load = () =>
      fetch("/api/cart")
        .then((r) => (r.ok ? r.json() : null))
        .then(setCart)
        .catch(() => {});
    load();
    window.addEventListener(CART_EVENT, load);
    return () => window.removeEventListener(CART_EVENT, load);
  }, []);

  return (
    <section className="rounded-box border border-rule bg-paper p-5 shadow-soft">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold tracking-[-0.02em]">Your order</h2>
        {cart?.restaurant && <span className="truncate text-[13px] font-semibold text-ink-3">{cart.restaurant.name}</span>}
      </div>
      {cart?.items?.length ? (
        <div className="mt-4">
          <Lines items={cart.items} />
          {cart.warnings.map((w: string) => (
            <p key={w} className="mt-3 rounded-xl bg-sun-tint px-3 py-2 text-[12px] font-semibold leading-4 text-[#7a4b00]">
              {w.replace(/ Ask the user.*$/, "")}
            </p>
          ))}
          <dl className="mt-4 space-y-1.5 border-t border-dashed border-rule pt-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-ink-3">Delivery time</dt>
              <dd className="font-bold tabular-nums">{cart.eta_minutes} min</dd>
            </div>
            <div className="flex items-baseline justify-between">
              <dt className="text-ink-3">Total</dt>
              <dd className="font-display text-xl font-extrabold tabular-nums">{rupees(cart.total)}</dd>
            </div>
          </dl>
        </div>
      ) : (
        <div className="mt-4 flex flex-col items-center rounded-2xl bg-ground px-4 py-7 text-center">
          <Plate emoji="🛍️" className="animate-float size-16 text-3xl" />
          <p className="mt-3 font-display text-base font-extrabold">Your cart is empty</p>
          <p className="mt-1 text-[13px] leading-5 text-ink-3">It fills in here as Genie adds dishes.</p>
        </div>
      )}
    </section>
  );
}
