// Products the user hid from their matches, because they're discontinued or
// just not for them. A whole product is hidden, with all its shades, and the
// list is remembered on this device.
const HIDDEN_PRODUCTS_STORAGE = "shadeFinder.hiddenProducts";

export const HIDE_REASONS = {
  discontinued: "Discontinued",
  "not-for-me": "Not for me",
};

export function isHidden(hiddenProducts, lineId) {
  return hiddenProducts.some((hidden) => hidden.lineId === lineId);
}

// Adds the product to the front of the list, newest first. Hiding it again
// with another reason just updates the reason.
export function hideProduct(hiddenProducts, product, reason) {
  const others = hiddenProducts.filter((hidden) => hidden.lineId !== product.lineId);
  return [{ lineId: product.lineId, brand: product.brand, productName: product.productName, reason }, ...others];
}

export function showProductAgain(hiddenProducts, lineId) {
  return hiddenProducts.filter((hidden) => hidden.lineId !== lineId);
}

// Only entries that look right are kept, since storage can hold anything.
function isValidEntry(entry) {
  return (
    typeof entry?.lineId === "string" &&
    typeof entry.brand === "string" &&
    typeof entry.productName === "string" &&
    entry.reason in HIDE_REASONS
  );
}

// Browser storage can be blocked (for example in private windows); the app
// then still works, it just won't remember hidden products.
export function loadHiddenProducts() {
  try {
    const saved = JSON.parse(localStorage.getItem(HIDDEN_PRODUCTS_STORAGE) ?? "[]");
    return Array.isArray(saved) ? saved.filter(isValidEntry) : [];
  } catch {
    return [];
  }
}

export function storeHiddenProducts(hiddenProducts) {
  try {
    localStorage.setItem(HIDDEN_PRODUCTS_STORAGE, JSON.stringify(hiddenProducts));
  } catch {
    // Not remembered, but they stay hidden for this visit.
  }
}
