// What the user cares about in a product, and whether a product fits it.
// Choices are remembered in this browser so they're there next visit.
//
// Only a price limit for now: the real makeup data doesn't reliably say
// whether a product is cruelty-free or vegan, its undertone, or its dyes.
const PREFERENCES_STORAGE = "shadeFinder.preferences";

export const noPreferences = { maxPrice: null };

export function hasPreferences(preferences) {
  return preferences.maxPrice !== null;
}

// One true/false per preference that applies to the product. A price limit
// only applies when the product's price is known in US dollars.
function checkedPreferenceResults(product, preferences) {
  const results = [];
  if (preferences.maxPrice !== null && product.price !== null && product.currency === "USD") {
    results.push(product.price <= preferences.maxPrice);
  }
  return results;
}

export function fitsPreferences(product, preferences) {
  const results = checkedPreferenceResults(product, preferences);
  return results.length > 0 && results.every((met) => met);
}

// The share of checked preferences the product meets, 0–100, or null when
// nothing checked applies to it. Kept separate from the color match percent.
export function preferenceFitPercent(product, preferences) {
  const results = checkedPreferenceResults(product, preferences);
  if (results.length === 0) {
    return null;
  }
  const metCount = results.filter((met) => met).length;
  return Math.round((metCount / results.length) * 100);
}

// Browser storage can be blocked (for example in private windows); the app
// then still works, it just won't remember the choices. Choices saved by
// older versions (cruelty-free, vegan, and so on) are ignored.
export function loadPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem(PREFERENCES_STORAGE) ?? "null");
    const maxPrice = Number(saved?.maxPrice);
    return { maxPrice: Number.isFinite(maxPrice) && maxPrice > 0 ? maxPrice : null };
  } catch {
    return { ...noPreferences };
  }
}

export function savePreferences(preferences) {
  try {
    localStorage.setItem(PREFERENCES_STORAGE, JSON.stringify(preferences));
  } catch {
    // Not remembered, but the choices still apply for this visit.
  }
}
