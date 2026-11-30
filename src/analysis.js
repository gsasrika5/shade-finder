// The Analysis tab's numbers: what the user's saved skincare has in common,
// what their saved shades look like, and how much switching would save. Each
// function only reads what's passed in, so the page and the tests share them.
import { checkIngredients } from "./avoid-list.js";
import { colorName, hexToRgb } from "./color.js";
import { skincareFlag, skincareFlagGroups } from "./ingredient-flags.js";
import { ingredientKey } from "./irritation.js";
import { priceInDollars } from "./product-details.js";

const TOP_COUNT = 5;

// [{ name, count }] from a list of names, most common first, then A to Z.
function countUp(names) {
  const counts = new Map();
  for (const name of names) {
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

// Saved skincare: how many have flags, which kinds, what's on the avoid list,
// and the ingredients two or more of them share (water left out).
export function skincareAnalysis(myProducts, avoidList) {
  const checks = myProducts.map((product) => checkIngredients(product.ingredients, avoidList));
  const flagGroupLabel = (ingredient) => {
    const group = skincareFlag(ingredient)?.group;
    return skincareFlagGroups.find((candidate) => candidate.id === group)?.label;
  };
  // Each product counts once per kind of flag, however many it has of that kind.
  const flagKinds = checks.flatMap((check) => [...new Set(check.watched.map(({ ingredient }) => flagGroupLabel(ingredient)))]);

  const labelNames = new Map();
  const sharedKeys = myProducts.flatMap((product) => {
    const keys = new Set();
    for (const ingredient of product.ingredients) {
      const key = ingredientKey(ingredient);
      if (key) {
        keys.add(key);
        if (!labelNames.has(key)) {
          labelNames.set(key, ingredient.replace(/\s+/g, " ").trim());
        }
      }
    }
    return [...keys];
  });

  return {
    productCount: myProducts.length,
    flaggedCount: checks.filter((check) => check.watched.length > 0).length,
    avoidedCount: checks.filter((check) => check.avoided.length > 0).length,
    flagKinds: countUp(flagKinds).slice(0, TOP_COUNT),
    commonIngredients: countUp(sharedKeys)
      .filter(({ count }) => count >= 2)
      .slice(0, TOP_COUNT)
      .map(({ name, count }) => ({ name: labelNames.get(name), count })),
  };
}

// The saved shades that still match a real product, each with its product.
function savedWithProducts(savedShades, products) {
  return savedShades
    .map((shade) => ({ shade, product: products.find((product) => product.id === shade.id) }))
    .filter(({ product }) => product);
}

// Saved shades: color families, brands, product types, and the average price
// of the ones priced in dollars.
export function shadeAnalysis(savedShades, products) {
  const saved = savedWithProducts(savedShades, products);
  const dollarPrices = saved.map(({ product }) => priceInDollars(product)).filter((price) => price !== null);
  const average = dollarPrices.length === 0 ? null : dollarPrices.reduce((sum, price) => sum + price, 0) / dollarPrices.length;
  return {
    shadeCount: saved.length,
    swatches: saved.map(({ product }) => product.shadeHex),
    colorFamilies: countUp(saved.map(({ product }) => colorName(hexToRgb(product.shadeHex)))).slice(0, TOP_COUNT),
    brands: countUp(saved.map(({ product }) => product.brand)).slice(0, TOP_COUNT),
    types: countUp(saved.map(({ product }) => product.category)),
    averagePrice: average === null ? null : Math.round(average * 100) / 100,
  };
}

// Savings: for shades saved with what the user paid for their own product,
// how much each match costs less (or more). Only dollar prices compare.
export function savingsAnalysis(savedShades, products) {
  const compared = savedWithProducts(savedShades, products)
    .filter(({ shade, product }) => shade.paidPrice && priceInDollars(product) !== null)
    .map(({ shade, product }) => ({
      name: `${product.brand} ${product.name}`,
      difference: Math.round((shade.paidPrice - priceInDollars(product)) * 100) / 100,
    }));
  const cheaper = compared.filter(({ difference }) => difference > 0);
  return {
    comparedCount: compared.length,
    cheaperCount: cheaper.length,
    totalSaved: Math.round(cheaper.reduce((sum, { difference }) => sum + difference, 0) * 100) / 100,
    biggest: cheaper.sort((a, b) => b.difference - a.difference)[0] ?? null,
  };
}
