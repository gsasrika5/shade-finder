// The Skincare tab's remembered choices for the dupes demo: "Only show
// gentle dupes" and the price limit. Shared with the My preferences page.
import { parsePaidPrice } from "./savings.js?v=d05706c";

const GENTLE_ONLY_STORAGE = "shadeFinder.skincareGentleOnly";
// Kept apart from the Makeup tab's price limit, since a skincare budget and a
// lipstick budget are usually different.
const MAX_PRICE_STORAGE = "shadeFinder.skincareMaxPrice";

// Browser storage can be blocked (for example in private windows); the box
// then starts unchecked and just isn't remembered.
export function loadGentleOnly() {
  try {
    return localStorage.getItem(GENTLE_ONLY_STORAGE) === "true";
  } catch {
    return false;
  }
}

export function saveGentleOnly(gentleOnly) {
  try {
    localStorage.setItem(GENTLE_ONLY_STORAGE, String(gentleOnly));
  } catch {
    // Not remembered, but the choice still applies for this visit.
  }
}

export function loadSkincareMaxPrice() {
  try {
    return parsePaidPrice(localStorage.getItem(MAX_PRICE_STORAGE) ?? "");
  } catch {
    return null;
  }
}

export function saveSkincareMaxPrice(maxPrice) {
  try {
    if (maxPrice === null) {
      localStorage.removeItem(MAX_PRICE_STORAGE);
    } else {
      localStorage.setItem(MAX_PRICE_STORAGE, String(maxPrice));
    }
  } catch {
    // Not remembered, but the limit still applies for this visit.
  }
}
