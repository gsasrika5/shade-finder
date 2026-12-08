// How a match's price compares with what the user paid for their product.
import { priceInDollars } from "./product-details.js?v=e3ad77a";

// Turns the "What did you pay?" box into a price, or null when it's empty or
// not a positive number, so a typo never shows misleading savings.
export function parsePaidPrice(text) {
  const price = Number(text);
  return text.trim() !== "" && Number.isFinite(price) && price > 0 ? price : null;
}

// Returns { text, saves } for a match, or null when no price was entered.
export function savingsLabel(matchPrice, paidPrice) {
  if (paidPrice === null) {
    return null;
  }
  const difference = Math.round((paidPrice - matchPrice) * 100) / 100;
  if (difference > 0) {
    return { text: `Save ${formatDollars(difference)}`, saves: true };
  }
  if (difference < 0) {
    return { text: `${formatDollars(-difference)} more`, saves: false };
  }
  return { text: "Same price", saves: false };
}

// Whole amounts show as "$22"; others keep their cents, like "$4.50".
function formatDollars(amount) {
  return Number.isInteger(amount) ? `$${amount}` : `$${amount.toFixed(2)}`;
}

// --- Savings on the Saved shades page ---
// Each saved shade compares the match's price with what the user paid for
// their own product, if they typed it when saving. Only dollar prices
// compare.

export const SAVINGS_ORDERS = ["oldest", "newest", "biggest"];

const toCents = (amount) => Math.round(amount * 100) / 100;

// One saved shade's savings: { status: "compared", paid, price, difference }
// (difference is how much less it costs, negative when it costs more), or a
// status saying why it isn't compared: "ignored" (the user chose not to
// count it), "no-dollar-price", or "no-paid" (saved without what they paid).
export function shadeSavings(shade, product) {
  if (shade.ignoreSavings) {
    return { status: "ignored" };
  }
  const price = priceInDollars(product);
  if (price === null) {
    return { status: "no-dollar-price" };
  }
  if (!shade.paidPrice) {
    return { status: "no-paid" };
  }
  return { status: "compared", paid: shade.paidPrice, price, difference: toCents(shade.paidPrice - price) };
}

// The total saved by switching (only shades that cost less count), and how
// many shades are compared, ignored, or still need something to compare.
export function savingsSummary(savingsList) {
  const compared = savingsList.filter(({ status }) => status === "compared");
  const cheaper = compared.filter(({ difference }) => difference > 0);
  return {
    totalSaved: toCents(cheaper.reduce((sum, { difference }) => sum + difference, 0)),
    cheaperCount: cheaper.length,
    comparedCount: compared.length,
    ignoredCount: savingsList.filter(({ status }) => status === "ignored").length,
  };
}

// Saved shade entries ({ savings, ... }) in the chosen order: as saved
// (oldest first), newest first, or biggest saving first, with shades that
// aren't compared after the rest in the order saved. Returns a new list.
export function orderSavedEntries(entries, order) {
  if (order === "newest") {
    return [...entries].reverse();
  }
  if (order === "biggest") {
    const saving = (entry) => (entry.savings.status === "compared" ? entry.savings.difference : -Infinity);
    return [...entries].sort((a, b) => (saving(a) === saving(b) ? 0 : saving(b) - saving(a)));
  }
  return [...entries];
}
