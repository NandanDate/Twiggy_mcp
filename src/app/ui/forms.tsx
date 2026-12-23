"use client";

import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import { createToken, type FormState, login, saveProfile, signup } from "@/app/actions";
import { ALLERGENS } from "@/lib/commerce/allergens";
import { CITY_NAMES } from "@/lib/profile";

const input =
  "w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200";
const label = "block text-sm font-medium text-zinc-700 mb-1";
const button =
  "rounded-md bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-60";

const DIET_LABELS = { veg: "Vegetarian", nonveg: "Non-vegetarian", jain: "Jain", eggetarian: "Eggetarian" } as const;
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
  diet: keyof typeof DIET_LABELS;
  allergens: string[];
  budget: number | null;
};

function Message({ state }: { state: FormState }) {
  if (state?.error)
    return (
      <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
        {state.error}
      </p>
    );
  if (state?.ok)
    return (
      <p role="status" className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">
        {state.ok}
      </p>
    );
  return null;
}

function ProfileFields({ values }: { values?: ProfileValues }) {
  const lat = useRef<HTMLInputElement>(null);
  const lng = useRef<HTMLInputElement>(null);
  const [geoError, setGeoError] = useState("");
  const known = new Set<string>(ALLERGENS);
  const other = (values?.allergens ?? []).filter((a) => !known.has(a)).join(", ");

  const locate = () => {
    setGeoError("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (lat.current) lat.current.value = pos.coords.latitude.toFixed(5);
        if (lng.current) lng.current.value = pos.coords.longitude.toFixed(5);
      },
      () => setGeoError("Could not read your location. The city centre will be used."),
    );
  };

  return (
    <>
      <div>
        <label className={label} htmlFor="name">
          Name
        </label>
        <input className={input} id="name" name="name" defaultValue={values?.name} autoComplete="name" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={label} htmlFor="city">
            City
          </label>
          <select className={input} id="city" name="city" defaultValue={values?.city ?? CITY_NAMES[0]} required>
            {CITY_NAMES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={label} htmlFor="diet">
            Diet
          </label>
          <select className={input} id="diet" name="diet" defaultValue={values?.diet ?? "veg"} required>
            {Object.entries(DIET_LABELS).map(([value, text]) => (
              <option key={value} value={value}>
                {text}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label className={label} htmlFor="address">
          Delivery address
        </label>
        <input
          className={input}
          id="address"
          name="address"
          defaultValue={values?.address}
          autoComplete="street-address"
          placeholder="Flat, street, area"
        />
      </div>
      <fieldset>
        <legend className={label}>Location pin (optional)</legend>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={lat}
            className={`${input} max-w-36`}
            name="lat"
            type="number"
            step="any"
            placeholder="Latitude"
            aria-label="Latitude"
            defaultValue={values?.lat ?? ""}
          />
          <input
            ref={lng}
            className={`${input} max-w-36`}
            name="lng"
            type="number"
            step="any"
            placeholder="Longitude"
            aria-label="Longitude"
            defaultValue={values?.lng ?? ""}
          />
          <button type="button" onClick={locate} className="text-sm font-medium text-orange-700 underline">
            Use my location
          </button>
        </div>
        <p className="mt-1 text-xs text-zinc-500">
          Used for delivery time. Left empty, the centre of your city is used. {geoError}
        </p>
      </fieldset>
      <fieldset>
        <legend className={label}>Allergens</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {ALLERGENS.map((a) => (
            <label key={a} className="flex items-center gap-2 text-sm text-zinc-800">
              <input type="checkbox" name="allergens" value={a} defaultChecked={values?.allergens.includes(a)} />
              {ALLERGEN_LABELS[a]}
            </label>
          ))}
        </div>
        <input
          className={`${input} mt-2`}
          name="other_allergens"
          aria-label="Other allergens, comma separated"
          placeholder="Other allergens, comma separated (e.g. fish, sesame)"
          defaultValue={other}
        />
        <p className="mt-1 text-xs text-zinc-500">Genie will never add a dish that contains these.</p>
      </fieldset>
      <div>
        <label className={label} htmlFor="budget">
          Default budget per order (₹)
        </label>
        <input
          className={`${input} max-w-40`}
          id="budget"
          name="budget"
          type="number"
          min={1}
          step={1}
          defaultValue={values?.budget ?? ""}
          placeholder="e.g. 500"
        />
      </div>
    </>
  );
}

function Credentials({ newPassword }: { newPassword: boolean }) {
  return (
    <>
      <div>
        <label className={label} htmlFor="email">
          Email
        </label>
        <input className={input} id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div>
        <label className={label} htmlFor="password">
          Password
        </label>
        <input
          className={input}
          id="password"
          name="password"
          type="password"
          minLength={8}
          autoComplete={newPassword ? "new-password" : "current-password"}
          required
        />
        {newPassword && <p className="mt-1 text-xs text-zinc-500">At least 8 characters.</p>}
      </div>
    </>
  );
}

export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form action={action} className="space-y-4">
      <Credentials newPassword={false} />
      <Message state={state} />
      <button className={button} disabled={pending}>
        {pending ? "Logging in…" : "Log in"}
      </button>
      <p className="text-sm text-zinc-600">
        New here?{" "}
        <Link className="font-medium text-orange-700 underline" href="/signup">
          Create an account
        </Link>
      </p>
    </form>
  );
}

export function SignupForm() {
  const [state, action, pending] = useActionState(signup, undefined);
  return (
    <form action={action} className="space-y-4">
      <Credentials newPassword />
      <ProfileFields />
      <Message state={state} />
      <button className={button} disabled={pending}>
        {pending ? "Creating account…" : "Create account"}
      </button>
      <p className="text-sm text-zinc-600">
        Already have an account?{" "}
        <Link className="font-medium text-orange-700 underline" href="/login">
          Log in
        </Link>
      </p>
    </form>
  );
}

export function ProfileForm({ values }: { values: ProfileValues }) {
  const [state, action, pending] = useActionState(saveProfile, undefined);
  return (
    <form action={action} className="space-y-4">
      <ProfileFields values={values} />
      <Message state={state} />
      <button className={button} disabled={pending}>
        {pending ? "Saving…" : "Save profile"}
      </button>
    </form>
  );
}

export function NewTokenForm() {
  const [state, action, pending] = useActionState(createToken, undefined);
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-3">
      <form action={action} className="flex flex-wrap items-end gap-2">
        <div className="grow">
          <label className={label} htmlFor="label">
            Token name
          </label>
          <input className={input} id="label" name="label" maxLength={60} placeholder="e.g. Claude Desktop" />
        </div>
        <button className={button} disabled={pending}>
          {pending ? "Creating…" : "Create token"}
        </button>
      </form>
      {state?.token && (
        <div role="status" className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <p className="font-medium">Copy this token now. It is not shown again.</p>
          <code className="mt-2 block break-all rounded bg-white px-2 py-1 font-mono text-xs">{state.token}</code>
          <button
            type="button"
            className="mt-2 text-sm font-medium text-orange-700 underline"
            onClick={() => navigator.clipboard.writeText(state.token!).then(() => setCopied(true))}
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      )}
    </div>
  );
}
