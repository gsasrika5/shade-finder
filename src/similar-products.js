// "Find similar real products": other real products on Open Beauty Facts of
// the same kind (serum, moisturizer, ...) that share a product's key active
// ingredients. The database has no prices, so these are similar products,
// not necessarily cheaper ones.
import { isSameProduct, searchByIngredientTags } from "./online-lookup.js?v=515d1ce";

const MAX_SIMILAR = 5;
const MIN_BEFORE_WIDENING = 3;

// The ingredients a skincare product is usually chosen for, most distinctive
// first, each with the name Open Beauty Facts searches by. Bases like water
// and glycerin are left out on purpose: nearly every product has them.
// Peptides and centella come in many forms with no one name to search by, so
// they only count toward what products share.
const KEY_ACTIVES = [
  { name: "Retinol", pattern: /\bretin(ol|al|yl)\b/i, tag: "en:retinol" },
  { name: "Salicylic acid", pattern: /salicylic acid/i, tag: "en:salicylic-acid" },
  { name: "Benzoyl peroxide", pattern: /benzoyl peroxide/i, tag: "en:benzoyl-peroxide" },
  { name: "Azelaic acid", pattern: /azelaic acid/i, tag: "en:azelaic-acid" },
  { name: "Glycolic acid", pattern: /glycolic acid/i, tag: "en:glycolic-acid" },
  { name: "Lactic acid", pattern: /lactic acid/i, tag: "en:lactic-acid" },
  { name: "Vitamin C", pattern: /\bascorbic acid|ascorbyl\b/i, tag: "en:ascorbic-acid" },
  { name: "Niacinamide", pattern: /niacinamide/i, tag: "en:niacinamide" },
  { name: "Ceramides", pattern: /\bceramide/i, tag: "en:ceramide-np" },
  { name: "Hyaluronic acid", pattern: /hyaluron/i, tag: "en:sodium-hyaluronate" },
  { name: "Peptides", pattern: /peptide/i, tag: null },
  { name: "Centella", pattern: /centella asiatica|madecassoside/i, tag: null },
  { name: "Zinc oxide", pattern: /zinc oxide/i, tag: "en:zinc-oxide" },
  { name: "Squalane", pattern: /squalane/i, tag: "en:squalane" },
  { name: "Urea", pattern: /^urea$/i, tag: "en:urea" },
  { name: "Panthenol", pattern: /panthenol/i, tag: "en:panthenol" },
];

// Kinds of skincare, told apart by words in the name. Checked in this order,
// so a "sun serum" is a sunscreen and an "eye cream" isn't a moisturizer.
const PRODUCT_TYPES = [
  { type: "sunscreen", pattern: /\bspf\b|sun ?(screen|cream|serum|block|fluid)|\buv\b/i },
  { type: "eye cream", pattern: /\beyes?\b/i },
  { type: "mask", pattern: /\bmask|masque/i },
  { type: "cleanser", pattern: /cleans|\bwash\b|\bfoam|micellar/i },
  { type: "toner", pattern: /\btoner|\btoning|\btonic|\bessence\b|\bmist\b/i },
  { type: "serum", pattern: /serum|ampoule|booster|concentrate/i },
  { type: "moisturizer", pattern: /\bcreams?\b|\bcr[eè]me\b|moisturi[sz]|lotion|emulsion|\bbalm\b|\bgel\b/i },
];

// Products for other parts of the body, and makeup, left out unless the
// product itself is one.
const OTHER_USES =
  /\bbody\b|\bhair\b|scalp|shampoo|conditioner|\bbaby\b|\bfoot\b|\bfeet\b|\bhands?\b|\blips?\b|deodorant|concealer|foundation|mascara|lipstick|blush|bronzer|eyeshadow|\bnail/i;

// The product's key actives, each once: [{ name, tag }], most distinctive first.
export function keyActives(ingredients) {
  return KEY_ACTIVES.filter(({ pattern }) => ingredients.some((ingredient) => pattern.test(ingredient.trim()))).map(
    ({ name, tag }) => ({ name, tag }),
  );
}

// "serum", "moisturizer", and so on, from the product's name, or null.
export function productType(name) {
  return PRODUCT_TYPES.find(({ pattern }) => pattern.test(name))?.type ?? null;
}

// Whether a product's name says it's skincare for the face: a known kind,
// and not for another part of the body or makeup.
export function isFaceSkincare(name) {
  return !OTHER_USES.test(name) && productType(name) !== null;
}

// "CeraVe" and "Cerave, L'Oréal" count as the same brand.
function isSameBrand(first, second) {
  const brands = (product) => product.brand.toLowerCase().split(",").map((brand) => brand.trim());
  return brands(first).some((brand) => brands(second).includes(brand));
}

// Whether a search result could stand in for the product: a different
// product, the same kind (when the kind is known), and not for another part
// of the body (or makeup) unless the product is too.
function isCandidate(candidate, product, type) {
  if (isSameProduct(candidate, product)) {
    return false;
  }
  if (OTHER_USES.test(candidate.name) && !OTHER_USES.test(product.name)) {
    return false;
  }
  return type === null || productType(candidate.name) === type;
}

// Returns { actives, type, products }: the product's key actives (names),
// its kind (or null), and up to five similar products, each with
// sharedActives. Other brands come first, since the point is an
// alternative, then the ones sharing the most actives. Searches for its top
// two searchable actives together, and if that finds too few, for its top
// one alone. search can be swapped in tests. Throws if the database can't be
// reached.
export async function findSimilarProducts(product, search = searchByIngredientTags) {
  const actives = keyActives(product.ingredients);
  const activeNames = actives.map(({ name }) => name);
  const type = productType(product.name);
  const searchable = actives.filter(({ tag }) => tag !== null);
  if (searchable.length === 0) {
    return { actives: activeNames, type, products: [] };
  }
  const found = [];
  const queries = searchable.length >= 2 ? [searchable.slice(0, 2), searchable.slice(0, 1)] : [searchable.slice(0, 1)];
  for (const query of queries) {
    for (const candidate of await search(query.map(({ tag }) => tag))) {
      if (isCandidate(candidate, product, type) && !found.some((other) => isSameProduct(other, candidate))) {
        const shared = keyActives(candidate.ingredients)
          .map(({ name }) => name)
          .filter((name) => activeNames.includes(name));
        if (shared.length > 0) {
          found.push({ ...candidate, sharedActives: shared });
        }
      }
    }
    if (found.length >= MIN_BEFORE_WIDENING) {
      break;
    }
  }
  const sameBrand = (candidate) => Number(isSameBrand(candidate, product));
  found.sort((a, b) => sameBrand(a) - sameBrand(b) || b.sharedActives.length - a.sharedActives.length);
  return { actives: activeNames, type, products: found.slice(0, MAX_SIMILAR) };
}
