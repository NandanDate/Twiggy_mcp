"use client";

import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import { createToken, type FormState, login, saveProfile, signup } from "@/app/actions";
import { btn, cx, field, fieldLabel, FoodMark, hint, Icon, type IconName, type MarkKind, Notice } from "@/app/ui/kit";
import { ALLERGENS } from "@/lib/commerce/allergens";
import { CITY_NAMES } from "@/lib/profile";

const DIETS: { value: string; label: string; note: string; marks: MarkKind[] }[] = [
  { value: "veg", label: "Vegetarian", note: "No egg, meat or fish", marks: ["veg"] },
  { value: "jain", label: "Jain", note: "Jain-friendly dishes only", marks: ["veg"] },
  { value: "eggetarian", label: "Eggetarian", note: "Vegetarian plus egg", marks: ["veg", "egg"] },
  { value: "nonveg", label: "Non-vegetarian", note: "Everything on the menu", marks: ["veg", "egg", "nonveg"] },
];

const ALLERGEN_LABELS: Record<(typeof ALLERGENS)[number], string> = {
  dairy: "Dairy",
  gluten: "Gluten",
  soy: "Soy",
  peanut: "Peanut",
  tree_nut: "Tree nuts",
  egg: "Egg",
  shellfish: "Shellfish",
};

export type ProfileValues = {
  name: string;
  address: string;
  city: string;
  lat: number | null;
  lng: number | null;
  diet: string;
  allergens: string[];
  budget: number | null;
};

function Message({ state }: { state: FormState }) {
  if (state?.error) return <Notice tone="error">{state.error}</Notice>;
  if (state?.ok) return <Notice tone="ok">{state.ok}</Notice>;
  return null;
}

/** A group of fields under one heading. */
function Group({ title, icon, children }: { title: string; icon: IconName; children: React.ReactNode }) {
  return (
    <div className="border-t border-rule py-6 first:border-t-0 first:pt-0">
      <h3 className="mb-4 flex items-center gap-2.5 text-base font-extrabold">
        <span className="grid size-8 place-items-center rounded-full bg-brand-tint text-brand-deep">
          <Icon name={icon} className="size-4" />
        </span>
        {title}
      </h3>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

const choice =
  "cursor-pointer rounded-ctl border border-rule bg-paper transition-[border-color,box-shadow,background-color,transform] duration-200 hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-soft has-[:focus-visible]:outline-[2.5px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand";

function ProfileFields({ values }: { values?: ProfileValues }) {
  const lat = useRef<HTMLInputElement>(null);
  const lng = useRef<HTMLInputElement>(null);
  const [geo, setGeo] = useState<"idle" | "busy" | "error">("idle");
  const known = new Set<string>(ALLERGENS);
  const other = (values?.allergens ?? []).filter((a) => !known.has(a)).join(", ");

  const locate = () => {
    setGeo("busy");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (lat.current) lat.current.value = pos.coords.latitude.toFixed(5);
        if (lng.current) lng.current.value = pos.coords.longitude.toFixed(5);
        setGeo("idle");
      },
      () => setGeo("error"),
    );
  };

  return (
    <>
      <Group title="Delivery" icon="pin">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={fieldLabel} htmlFor="name">
              Name
            </label>
            <input className={field} id="name" name="name" defaultValue={values?.name} autoComplete="name" />
          </div>
          <div>
            <label className={fieldLabel} htmlFor="city">
              City
            </label>
            <select className={field} id="city" name="city" defaultValue={values?.city ?? CITY_NAMES[0]} required>
              {CITY_NAMES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className={fieldLabel} htmlFor="address">
            Delivery address
          </label>
          <input
            className={field}
            id="address"
            name="address"
            defaultValue={values?.address}
            autoComplete="street-address"
            placeholder="Flat, street, area"
          />
        </div>
        <fieldset>
          <legend className={fieldLabel}>Location pin (optional)</legend>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={lat}
              className={cx(field, "!w-32 font-mono !text-sm")}
              name="lat"
              type="number"
              step="any"
              placeholder="Latitude"
              aria-label="Latitude"
              defaultValue={values?.lat ?? ""}
            />
            <input
              ref={lng}
              className={cx(field, "!w-32 font-mono !text-sm")}
              name="lng"
              type="number"
              step="any"
              placeholder="Longitude"
              aria-label="Longitude"
              defaultValue={values?.lng ?? ""}
            />
            <button type="button" onClick={locate} disabled={geo === "busy"} className={btn.plain}>
              <Icon name="pin" className="size-4" />
              {geo === "busy" ? "Locating…" : "Use my location"}
            </button>
          </div>
          <p className={hint}>
            {geo === "error"
              ? "Could not read your location. The centre of your city will be used."
              : "Sets your delivery time. Left empty, the centre of your city is used."}
          </p>
        </fieldset>
      </Group>

      <Group title="Diet" icon="store">
        <fieldset>
          <legend className="sr-only">Diet</legend>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {DIETS.map((d, i) => (
              <label
                key={d.value}
                className={cx(choice, "flex items-start gap-3 p-3.5 has-[:checked]:border-brand has-[:checked]:bg-brand-tint has-[:checked]:shadow-soft")}
              >
                <input
                  type="radio"
                  name="diet"
                  id={i === 0 ? "diet" : undefined}
                  value={d.value}
                  defaultChecked={(values?.diet ?? "veg") === d.value}
                  className="mt-0.5 size-4 accent-brand outline-none"
                  required
                />
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 text-[15px] font-bold">
                    {d.label}
                    <span className="flex gap-0.5">
                      {d.marks.map((m) => (
                        <FoodMark key={m} kind={m} className="!size-3.5" />
                      ))}
                    </span>
                  </span>
                  <span className="block text-[13px] text-ink-3">{d.note}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </Group>

      <Group title="Allergens" icon="lock">
        <fieldset>
          <legend className="sr-only">Allergens</legend>
          <div className="flex flex-wrap gap-2">
            {ALLERGENS.map((a) => (
              <label
                key={a}
                className={cx(
                  choice,
                  "inline-flex items-center gap-2 !rounded-full px-3.5 py-2 text-sm font-bold has-[:checked]:border-danger has-[:checked]:bg-danger-tint has-[:checked]:text-danger",
                )}
              >
                <input
                  type="checkbox"
                  name="allergens"
                  value={a}
                  defaultChecked={values?.allergens.includes(a)}
                  className="size-4 accent-danger outline-none"
                />
                {ALLERGEN_LABELS[a]}
              </label>
            ))}
          </div>
          <input
            className={cx(field, "mt-3")}
            name="other_allergens"
            aria-label="Other allergens, comma separated"
            placeholder="Others, comma separated: fish, sesame"
            defaultValue={other}
          />
          <p className={hint}>Checked in code on every add to cart. A dish containing any of these is refused.</p>
        </fieldset>
      </Group>

      <Group title="Budget" icon="bag">
        <div>
          <label className={fieldLabel} htmlFor="budget">
            Usual spend per order
          </label>
          <div className="relative w-44">
            <span className="pointer-events-none absolute inset-y-0 left-4 grid place-items-center text-[15px] font-extrabold text-ink-2">
              ₹
            </span>
            <input
              className={cx(field, "!pl-9")}
              id="budget"
              name="budget"
              type="number"
              min={1}
              step={1}
              defaultValue={values?.budget ?? ""}
              placeholder="500"
            />
          </div>
          <p className={hint}>Genie asks again before going over this, and always above ₹2,000.</p>
        </div>
      </Group>
    </>
  );
}

function Credentials({
  newPassword,
  email,
  password,
}: {
  newPassword: boolean;
  email?: React.Ref<HTMLInputElement>;
  password?: React.Ref<HTMLInputElement>;
}) {
  const [show, setShow] = useState(false);
  return (
    <>
      <div>
        <label className={fieldLabel} htmlFor="email">
          Email
        </label>
        <div className="relative">
          <Icon name="mail" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-3" />
          <input
            ref={email}
            className={cx(field, "!pl-12")}
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
          />
        </div>
      </div>
      <div>
        <label className={fieldLabel} htmlFor="password">
          Password
        </label>
        <div className="relative">
          <Icon name="lock" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-3" />
          <input
            ref={password}
            className={cx(field, "!px-12")}
            id="password"
            name="password"
            type={show ? "text" : "password"}
            minLength={8}
            autoComplete={newPassword ? "new-password" : "current-password"}
            placeholder={newPassword ? "At least 8 characters" : "Your password"}
            required
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? "Hide password" : "Show password"}
            aria-pressed={show}
            className="absolute right-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-ink-3 hover:bg-brand-tint hover:text-brand-deep"
          >
            <Icon name={show ? "eye" : "eyeOff"} />
          </button>
        </div>
      </div>
    </>
  );
}

function Submit({ pending, idle, busy, wide }: { pending: boolean; idle: string; busy: string; wide?: boolean }) {
  return (
    <button className={cx(btn.primary, wide && "w-full !py-4 !text-[15px]")} disabled={pending}>
      {pending ? busy : idle}
    </button>
  );
}

const DEMOS = [
  { email: "veg@twiggy.demo", label: "Vegetarian", note: "No peanut · Bengaluru", mark: "veg" as const },
  { email: "nonveg@twiggy.demo", label: "Non-vegetarian", note: "Mumbai", mark: "nonveg" as const },
];

export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  const form = useRef<HTMLFormElement>(null);
  const email = useRef<HTMLInputElement>(null);
  const password = useRef<HTMLInputElement>(null);

  // The demo accounts are public (see README), so one click fills them in and submits.
  const demo = (address: string) => {
    if (!email.current || !password.current) return;
    email.current.value = address;
    password.current.value = "twiggy-demo";
    form.current?.requestSubmit();
  };

  return (
    <form ref={form} action={action} className="animate-rise mt-7 space-y-4" style={{ animationDelay: "160ms" }}>
      <div className="grid gap-3 sm:grid-cols-2">
        {DEMOS.map((d) => (
          <button
            key={d.email}
            type="button"
            onClick={() => demo(d.email)}
            disabled={pending}
            className={cx(choice, "flex items-center gap-3 px-3.5 py-3 text-left disabled:opacity-60")}
          >
            <FoodMark kind={d.mark} className="!size-5" />
            <span className="min-w-0">
              <span className="block text-sm font-extrabold">{d.label} demo</span>
              <span className="block truncate text-[12px] text-ink-3">{d.note}</span>
            </span>
          </button>
        ))}
      </div>

      <p className="flex items-center gap-3 py-1 text-[13px] text-ink-3 before:h-px before:grow before:bg-rule after:h-px after:grow after:bg-rule">
        or continue with email
      </p>

      <Credentials newPassword={false} email={email} password={password} />
      <Message state={state} />
      <Submit pending={pending} idle="Log in" busy="Logging in…" wide />
      <p className="pt-1 text-center text-sm text-ink-2">
        Don&apos;t have an account?{" "}
        <Link className={btn.link} href="/signup">
          Create an account
        </Link>
      </p>
    </form>
  );
}

export function SignupForm() {
  const [state, action, pending] = useActionState(signup, undefined);
  return (
    <form action={action} className="animate-rise mt-7" style={{ animationDelay: "160ms" }}>
      <Group title="Account" icon="user">
        <Credentials newPassword />
      </Group>
      <ProfileFields />
      <div className="space-y-4 border-t border-rule pt-6">
        <Message state={state} />
        <Submit pending={pending} idle="Create account" busy="Creating account…" wide />
        <p className="text-center text-sm text-ink-2">
          Have an account?{" "}
          <Link className={btn.link} href="/login">
            Log in
          </Link>
        </p>
      </div>
    </form>
  );
}

export function ProfileForm({ values }: { values: ProfileValues }) {
  const [state, action, pending] = useActionState(saveProfile, undefined);
  return (
    <form action={action}>
      <ProfileFields values={values} />
      <div className="flex flex-wrap items-center gap-3 border-t border-rule pt-6">
        <Submit pending={pending} idle="Save profile" busy="Saving…" />
        <Message state={state} />
      </div>
    </form>
  );
}

export function NewTokenForm() {
  const [state, action, pending] = useActionState(createToken, undefined);
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-4">
      <form action={action} className="space-y-2.5">
        <div>
          <label className={fieldLabel} htmlFor="label">
            Token name
          </label>
          <input className={field} id="label" name="label" maxLength={60} placeholder="Claude Desktop" />
        </div>
        <Submit pending={pending} idle="Create token" busy="Creating…" />
      </form>
      {state?.token && (
        <div role="status" className="animate-rise overflow-hidden rounded-ctl bg-sun-tint">
          <p className="bg-sun px-4 py-2.5 text-sm font-extrabold">Copy this token now. It is not shown again.</p>
          <code className="block break-all px-4 pt-3 font-mono text-[13px] leading-5">{state.token}</code>
          <div className="p-3">
            <button
              type="button"
              className={cx(btn.plain, "!px-4 !py-2.5")}
              onClick={() => navigator.clipboard.writeText(state.token!).then(() => setCopied(true))}
            >
              <Icon name={copied ? "check" : "key"} className="size-4" />
              {copied ? "Copied" : "Copy token"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
