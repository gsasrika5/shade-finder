// What the user cares about in a product, and whether a product fits it.
// Choices are remembered in this browser so they're there next visit.
//
// A price limit, and "My palette first" for the looks and colors picked on
// the Analysis tab. The real makeup data doesn't reliably say whether a
// product is cruelty-free or vegan, its undertone, or its dyes.
import { PALETTE_CATEGORIES, paletteColors, paletteMatch } from "./palette.js?v=515d1ce";

const PREFERENCES_STORAGE = "shadeFinder.preferences";

// paletteFirst starts on, so picking looks on the Analysis tab changes the
// matches without a second step. palette is passed in, not saved here.
export const noPreferences = { maxPrice: null, paletteFirst: true };

function usesPalette(preferences) {
  return preferences.paletteFirst && preferences.palette !== undefined && paletteColors(preferences.palette).length > 0;
}

export function hasPreferences(preferences) {
  return preferences.maxPrice !== null || usesPalette(preferences);
}

// One true/false per preference that applies to the product. A price limit
// only applies when the product's price is known in US dollars; the palette
// only to lipsticks and blushes.
function checkedPreferenceResults(product, preferences) {
  const results = [];
  if (preferences.maxPrice !== null && product.price !== null && product.currency === "USD") {
    results.push(product.price <= preferences.maxPrice);
  }
  if (usesPalette(preferences) && PALETTE_CATEGORIES.includes(product.category)) {
    results.push(paletteMatch(product, preferences.palette) !== null);
  }
  return results;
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
    return {
      maxPrice: Number.isFinite(maxPrice) && maxPrice > 0 ? maxPrice : null,
      paletteFirst: saved?.paletteFirst !== false,
    };
  } catch {
    return { ...noPreferences };
  }
}

// Saves the choices, leaving out the palette, which the Analysis tab saves.
export function savePreferences({ maxPrice, paletteFirst }) {
  try {
    localStorage.setItem(PREFERENCES_STORAGE, JSON.stringify({ maxPrice, paletteFirst }));
  } catch {
    // Not remembered, but the choices still apply for this visit.
  }
}
