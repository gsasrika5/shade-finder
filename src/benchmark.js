// Scores the Makeup tab on real, labeled photos. Each label says where to tap,
// the product type, and the true shade: a database shade (productId) when the
// product is in the database, and its color (trueHex) either way.
import { colorDistance, findClosestProducts, hexToRgb } from "./color.js?v=e3ad77a";

// The user sees the closest matches first; the benchmark counts the top 3.
export const TOP_MATCHES = 3;
// Colors this close look like the same shade (about 2 is barely noticeable,
// 10 or more is clearly different).
export const LOOKS_SAME_DISTANCE = 10;

const CATEGORIES = ["lipstick", "foundation", "blush"];
const HEX_PATTERN = /^#[0-9a-f]{6}$/i;

// What a label still needs before it can be scored, as everyday words.
export function missingFromLabel(label) {
  const missing = [];
  if (!label.tap) {
    missing.push("a tap on the makeup");
  }
  if (!CATEGORIES.includes(label.category)) {
    missing.push("the product type");
  }
  if (!HEX_PATTERN.test(label.trueHex ?? "")) {
    missing.push("the true shade");
  }
  return missing;
}

// How the app did on one photo, given the color it read at the labeled tap.
export function scorePhoto(label, pickedRgb, productList) {
  const trueRgb = hexToRgb(label.trueHex);
  const topMatches = findClosestProducts(pickedRgb, productList, { limit: TOP_MATCHES });
  const topMatch = topMatches[0] ?? null;
  const trueProduct = productList.find((product) => product.id === label.productId) ?? null;
  return {
    file: label.file,
    pickedRgb,
    topMatches,
    inDatabase: trueProduct !== null,
    readError: colorDistance(pickedRgb, trueRgb),
    rightShadeInTop: trueProduct !== null && topMatches.some((match) => match.id === trueProduct.id),
    rightProductInTop: trueProduct !== null && topMatches.some((match) => match.lineId === trueProduct.lineId),
    trueShadeRank: trueProduct === null ? null : rankOf(trueProduct, pickedRgb, productList),
    topMatchLooksRight: topMatch !== null && colorDistance(hexToRgb(topMatch.shadeHex), trueRgb) <= LOOKS_SAME_DISTANCE,
    rightType: topMatch !== null && topMatch.category === label.category,
  };
}

// Where the true shade ranks among every shade in the database (1 = closest),
// so a miss shows whether it was nearly right or far off.
function rankOf(trueProduct, pickedRgb, productList) {
  const trueDistance = colorDistance(pickedRgb, hexToRgb(trueProduct.shadeHex));
  return 1 + productList.filter((product) => colorDistance(pickedRgb, hexToRgb(product.shadeHex)) < trueDistance).length;
}

// The run's scores, from every photo's result.
export function summarizeRun(results) {
  const inDatabase = results.filter((result) => result.inDatabase);
  const count = (list, key) => list.filter((result) => result[key]).length;
  const totalReadError = results.reduce((sum, result) => sum + result.readError, 0);
  return {
    photos: results.length,
    inDatabase: inDatabase.length,
    rightShadeInTop: count(inDatabase, "rightShadeInTop"),
    rightProductInTop: count(inDatabase, "rightProductInTop"),
    topMatchLooksRight: count(results, "topMatchLooksRight"),
    rightType: count(results, "rightType"),
    averageReadError: results.length === 0 ? null : Math.round((totalReadError / results.length) * 10) / 10,
  };
}

// A photo counts as a miss when its right shade isn't in the top matches (or,
// for a product the database doesn't have, the closest match looks different).
export function isMiss(result) {
  return result.inDatabase ? !result.rightShadeInTop : !result.topMatchLooksRight;
}

// Shades whose brand, product, and shade name contain every typed word.
export function searchShades(query, productList, limit = 8) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return [];
  }
  return productList
    .filter((product) => {
      const text = `${product.brand} ${product.productName} ${product.shade ?? ""}`.toLowerCase();
      return words.every((word) => text.includes(word));
    })
    .slice(0, limit);
}
