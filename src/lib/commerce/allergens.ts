// Allergen vocabulary of the dataset, and normalisation of whatever a user or client sends.

export const ALLERGENS = ["dairy", "gluten", "soy", "peanut", "tree_nut", "egg", "shellfish"] as const;
export type Allergen = (typeof ALLERGENS)[number];

// Each key is already lowercased, singular, with spaces and hyphens as underscores.
const SYNONYMS: Record<string, Allergen[]> = {
  milk: ["dairy"],
  lactose: ["dairy"],
  paneer: ["dairy"],
  cheese: ["dairy"],
  butter: ["dairy"],
  ghee: ["dairy"],
  curd: ["dairy"],
  dahi: ["dairy"],
  wheat: ["gluten"],
  maida: ["gluten"],
  atta: ["gluten"],
  soya: ["soy"],
  soybean: ["soy"],
  tofu: ["soy"],
  groundnut: ["peanut"],
  moongphali: ["peanut"],
  nut: ["peanut", "tree_nut"],
  treenut: ["tree_nut"],
  cashew: ["tree_nut"],
  kaju: ["tree_nut"],
  almond: ["tree_nut"],
  badam: ["tree_nut"],
  walnut: ["tree_nut"],
  pistachio: ["tree_nut"],
  anda: ["egg"],
  prawn: ["shellfish"],
  shrimp: ["shellfish"],
  crab: ["shellfish"],
  lobster: ["shellfish"],
  seafood: ["shellfish"],
};

const canonical = new Set<string>(ALLERGENS);

/**
 * Maps free-form allergen names to the dataset vocabulary.
 * Unknown names (e.g. "fish", "sesame") are kept, lowercased, so a later
 * dish-name keyword check can still act on them. Never drops an entry.
 */
export function normalizeAllergens(input: readonly string[]): string[] {
  const out = new Set<string>();
  for (const raw of input) {
    const key = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
    if (!key) continue;
    const singular = key.length > 3 && key.endsWith("s") ? key.slice(0, -1) : key;
    const hit = [key, singular].find((k) => canonical.has(k) || k in SYNONYMS);
    if (!hit) out.add(key);
    else if (canonical.has(hit)) out.add(hit);
    else SYNONYMS[hit].forEach((a) => out.add(a));
  }
  return [...out].sort();
}
