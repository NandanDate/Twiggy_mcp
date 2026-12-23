"use client";

import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import { createToken, type FormState, login, saveProfile, signup } from "@/app/actions";
import { btn, cx, field, fieldLabel, FoodMark, hint, type MarkKind, Notice } from "@/app/ui/kit";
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

/** A group of fields under one ruled heading. */
function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-t-[1.5px] border-ink px-4 py-5 first:border-t-0 sm:px-5">
      <h3 className="mb-4 font-sans text-[15px] font-bold">{title}</h3>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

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
      <Group title="Delivery">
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
              className={cx(field, "!w-36 font-mono !text-sm")}
              name="lat"
              type="number"
              step="any"
              placeholder="Latitude"
              aria-label="Latitude"
              defaultValue={values?.lat ?? ""}
            />
            <input
              ref={lng}
              className={cx(field, "!w-36 font-mono !text-sm")}
              name="lng"
              type="number"
              step="any"
              placeholder="Longitude"
              aria-label="Longitude"
              defaultValue={values?.lng ?? ""}
            />
            <button type="button" onClick={locate} disabled={geo === "busy"} className={btn.plain}>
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

      <Group title="Diet">
        <fieldset>
          <legend className="sr-only">Diet</legend>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {DIETS.map((d, i) => (
              <label
                key={d.value}
                className="flex cursor-pointer items-start gap-3 rounded-ctl border-[1.5px] border-rule bg-paper p-3 hover:border-ink has-[:checked]:border-brand has-[:checked]:bg-brand-tint has-[:focus-visible]:outline-[2.5px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand"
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
                  <span className="flex items-center gap-1.5 text-[15px] font-semibold">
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

      <Group title="Allergens">
        <fieldset>
          <legend className="sr-only">Allergens</legend>
          <div className="flex flex-wrap gap-2">
            {ALLERGENS.map((a) => (
              <label
                key={a}
                className="inline-flex cursor-pointer items-center gap-2 rounded-ctl border-[1.5px] border-rule bg-paper px-3 py-2 text-sm font-semibold hover:border-ink has-[:checked]:border-danger has-[:checked]:bg-danger-tint has-[:checked]:text-danger has-[:focus-visible]:outline-[2.5px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand"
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

      <Group title="Budget">
        <div>
          <label className={fieldLabel} htmlFor="budget">
            Usual spend per order
          </label>
          <div className="flex w-44 overflow-hidden rounded-ctl border-[1.5px] border-ink bg-paper focus-within:border-brand focus-within:ring-[3px] focus-within:ring-brand-tint">
            <span className="grid w-10 place-items-center border-r-[1.5px] border-ink bg-ground text-[15px] font-bold">
              ₹
            </span>
            <input
              className="w-full bg-transparent px-3 py-2.5 text-[15px] outline-none placeholder:text-ink-3"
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

function Credentials({ newPassword }: { newPassword: boolean }) {
  return (
    <>
      <div>
        <label className={fieldLabel} htmlFor="email">
          Email
        </label>
        <input className={field} id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div>
        <label className={fieldLabel} htmlFor="password">
          Password
        </label>
        <input
          className={field}
          id="password"
          name="password"
          type="password"
          minLength={8}
          autoComplete={newPassword ? "new-password" : "current-password"}
          required
        />
        {newPassword && <p className={hint}>At least 8 characters.</p>}
      </div>
    </>
  );
}

function Submit({ pending, idle, busy }: { pending: boolean; idle: string; busy: string }) {
  return (
    <button className={btn.primary} disabled={pending}>
      {pending ? busy : idle}
    </button>
  );
}

export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form action={action} className="space-y-4 p-4 sm:p-5">
      <Credentials newPassword={false} />
      <Message state={state} />
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <Submit pending={pending} idle="Log in" busy="Logging in…" />
        <p className="text-sm text-ink-2">
          New here?{" "}
          <Link className={btn.link} href="/signup">
            Create an account
          </Link>
        </p>
      </div>
    </form>
  );
}

export function SignupForm() {
  const [state, action, pending] = useActionState(signup, undefined);
  return (
    <form action={action}>
      <Group title="Account">
        <Credentials newPassword />
      </Group>
      <ProfileFields />
      <div className="space-y-4 border-t-[1.5px] border-ink bg-ground px-4 py-4 sm:px-5">
        <Message state={state} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Submit pending={pending} idle="Create account" busy="Creating account…" />
          <p className="text-sm text-ink-2">
            Have an account?{" "}
            <Link className={btn.link} href="/login">
              Log in
            </Link>
          </p>
        </div>
      </div>
    </form>
  );
}

export function ProfileForm({ values }: { values: ProfileValues }) {
  const [state, action, pending] = useActionState(saveProfile, undefined);
  return (
    <form action={action}>
      <ProfileFields values={values} />
      <div className="flex flex-wrap items-center gap-3 border-t-[1.5px] border-ink bg-ground px-4 py-4 sm:px-5">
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
      <form action={action} className="flex flex-wrap items-end gap-2.5">
        <div className="min-w-40 grow">
          <label className={fieldLabel} htmlFor="label">
            Token name
          </label>
          <input className={field} id="label" name="label" maxLength={60} placeholder="Claude Desktop" />
        </div>
        <Submit pending={pending} idle="Create token" busy="Creating…" />
      </form>
      {state?.token && (
        <div role="status" className="animate-rise overflow-hidden rounded-ctl border-[1.5px] border-ink">
          <p className="border-b-[1.5px] border-ink bg-sun px-3 py-2 text-sm font-bold">
            Copy this token now. It is not shown again.
          </p>
          <div className="flex items-stretch bg-paper">
            <code className="block grow break-all px-3 py-2.5 font-mono text-[13px] leading-5">{state.token}</code>
            <button
              type="button"
              className="shrink-0 border-l-[1.5px] border-ink bg-ground px-4 text-sm font-semibold hover:bg-brand-tint"
              onClick={() => navigator.clipboard.writeText(state.token!).then(() => setCopied(true))}
            >
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
