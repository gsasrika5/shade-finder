// Shared pieces of a product's details: its price, photo, tags, animal
// testing status, and its ingredient list with dyes to watch called out.
import { dyeFlag, flagLevels } from "./ingredient-flags.js?v=d05706c";

const LEVEL_ORDER = ["restricted", "irritant", "debated"];

// A link to where a flag's reason comes from, opening in a new tab so the
// app keeps its place.
export function sourceLink(source, text = "Source") {
  const link = document.createElement("a");
  link.className = "flag-source";
  link.href = source.url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = text;
  link.title = source.name;
  link.setAttribute("aria-label", `Source: ${source.name} (opens in a new tab)`);
  return link;
}

// Links to several sources, to append after a sentence: "Source" for one,
// "Sources: 1, 2, 3" for more, each number a link named for its page, so a
// row of identical "Source" links doesn't pile up.
export function sourceLinks(sources) {
  if (sources.length === 1) {
    return [sourceLink(sources[0])];
  }
  return ["Sources: ", ...sources.flatMap((source, index) => (index === 0 ? [] : [", "]).concat(sourceLink(source, String(index + 1))))];
}

// Fills an element with "🚫 Mercury: reason Source", for a flag with a level,
// reason, and source.
function writeFlag(element, names, flag) {
  const level = flagLevels[flag.level] ?? flagLevels.irritant;
  element.dataset.level = flag.level;
  element.title = level.label;
  element.append(`${level.icon} ${names}: ${flag.reason} `);
  if (flag.source) {
    element.append(sourceLink(flag.source));
  }
}

const animalTestingLabels = {
  "cruelty-free": "🐰 Cruelty-free",
  tested: "Tested on animals",
  unknown: "Animal testing: unknown",
};

export function animalTestingBadge(status) {
  const badge = document.createElement("p");
  // Object.hasOwn, not `in`: `in` also finds names every object has built in,
  // so an AI answer like "toString" would show JavaScript code as the label.
  const knownStatus = Object.hasOwn(animalTestingLabels, status) ? status : "unknown";
  badge.className = `animal-testing animal-testing-${knownStatus}`;
  badge.textContent = animalTestingLabels[knownStatus];
  return badge;
}

// Lists the ingredients, flagging the ones worth watching. Makeup flags dyes;
// skincare passes its own rule and calls them "ingredients" instead. The rule
// returns a flag ({ level, reason, source }), or { avoided: true, reason } for
// an ingredient on the user's own avoid list, which gets ⛔ and isn't counted
// as one to watch.
export function ingredientList(ingredients, { warningFor = dyeFlag, watchedName = "dye" } = {}) {
  const list = document.createElement("ul");
  list.className = "ingredient-list";
  let flaggedCount = 0;
  for (const ingredient of ingredients) {
    const item = document.createElement("li");
    const warning = warningFor(ingredient);
    if (warning?.avoided) {
      item.className = "ingredient-flagged ingredient-avoided";
      item.textContent = `⛔ ${ingredient}: ${warning.reason}`;
    } else if (warning) {
      flaggedCount += 1;
      item.className = "ingredient-flagged";
      writeFlag(item, ingredient, warning);
    } else {
      item.textContent = ingredient;
    }
    list.append(item);
  }

  const summary = document.createElement("p");
  summary.className = "dye-summary";
  summary.textContent =
    flaggedCount === 0
      ? `No ${watchedName}s to watch.`
      : `${flaggedCount} ${flaggedCount === 1 ? watchedName : `${watchedName}s`} to watch.`;

  const fragment = document.createDocumentFragment();
  fragment.append(summary, list);
  return fragment;
}

// The summary at the top of a skincare card, following the user's own list:
// "⛔ Contains 1 ingredient you avoid: Coconut Oil", then the ingredients to
// watch with their reasons (or "✓ No ingredients to watch"), then a quiet note
// naming flags left out because the user is OK with them. Takes the result of
// checkIngredients. Ingredients with the same reason share one line
// ("Limonene, Linalool: A fragrance allergen…") so a label with many fragrance
// allergens doesn't repeat itself.
export function ingredientCheck({ avoided, watched, okWith = [] }) {
  const check = document.createElement("div");
  const level = avoided.length > 0 ? "avoid" : watched.length > 0 ? "watch" : "gentle";
  check.className = `ingredient-check ${level}`;
  if (avoided.length > 0) {
    const banner = document.createElement("p");
    banner.className = "avoided-banner";
    banner.textContent = `⛔ Contains ${avoided.length} ${avoided.length === 1 ? "ingredient" : "ingredients"} you avoid: ${avoided.join(", ")}`;
    check.append(banner);
  }

  const heading = document.createElement("p");
  if (watched.length > 0) {
    const mostSerious = LEVEL_ORDER.find((level) => watched.some((flag) => flag.level === level)) ?? "irritant";
    heading.textContent = `${flagLevels[mostSerious].icon} ${watched.length} ${watched.length === 1 ? "ingredient" : "ingredients"} to watch:`;
  } else {
    heading.textContent = avoided.length > 0 ? "No other ingredients to watch" : "✓ No ingredients to watch";
  }
  check.append(heading);
  if (watched.length > 0) {
    const list = document.createElement("ul");
    // Most serious first, ingredients sharing a reason on one line.
    const byReason = new Map();
    for (const flag of watched) {
      const line = byReason.get(flag.reason) ?? { flag, ingredients: [] };
      line.ingredients.push(flag.ingredient);
      byReason.set(flag.reason, line);
    }
    const lines = [...byReason.values()].sort(
      (a, b) => LEVEL_ORDER.indexOf(a.flag.level) - LEVEL_ORDER.indexOf(b.flag.level),
    );
    for (const { flag, ingredients } of lines) {
      const item = document.createElement("li");
      writeFlag(item, ingredients.join(", "), flag);
      list.append(item);
    }
    check.append(list);
  }

  if (okWith.length > 0) {
    const note = document.createElement("p");
    note.className = "ok-with";
    note.textContent = `Not flagged because you're OK with: ${okWith.join(", ")}`;
    check.append(note);
  }
  return check;
}

// The red "⛔ Contains 1 ingredient you avoid: Carmine" line for a makeup card,
// shown on the card itself so it's seen without opening the ingredients. Null
// when the product has nothing on the user's list.
export function avoidBanner(avoided) {
  if (avoided.length === 0) {
    return null;
  }
  const banner = document.createElement("p");
  banner.className = "avoided-banner makeup-avoided";
  banner.textContent = `⛔ Contains ${avoided.length} ${avoided.length === 1 ? "ingredient" : "ingredients"} you avoid: ${avoided.join(", ")}`;
  return banner;
}

const CURRENCY_SIGNS = { USD: "$", GBP: "£", CAD: "CA$" };

// "$9", "$11.99", "£27.50", or "Price not listed". Real makeup prices come
// from brand websites up to 2018, in the brand's own currency.
export function priceText(product) {
  if (product.price === null || product.price === undefined) {
    return "Price not listed";
  }
  const sign = CURRENCY_SIGNS[product.currency ?? "USD"] ?? "$";
  const amount = Number.isInteger(product.price) ? String(product.price) : product.price.toFixed(2);
  return `${sign}${amount}`;
}

// The price in US dollars, for savings, or null when it isn't in dollars.
export function priceInDollars(product) {
  return product.price !== null && (product.currency ?? "USD") === "USD" ? product.price : null;
}

// The product's photo from the database, or null when it has none. A photo
// that fails to load (an old link) is removed instead of showing as broken.
export function productPhoto(product) {
  if (!product.imageUrl) {
    return null;
  }
  const photo = document.createElement("img");
  photo.className = "product-photo";
  photo.src = product.imageUrl;
  photo.alt = `${product.brand} ${product.productName ?? product.name}`;
  photo.loading = "lazy";
  photo.addEventListener("error", () => photo.remove());
  return photo;
}

// "🏷️ Listed as cruelty-free and vegan" when the database tags the product,
// or null. Most products aren't tagged either way.
export function productTags(product) {
  const tags = [product.crueltyFree && "cruelty-free", product.vegan && "vegan"].filter(Boolean);
  if (tags.length === 0) {
    return null;
  }
  const line = document.createElement("p");
  line.className = "product-tags";
  line.textContent = `🏷️ Listed as ${tags.join(" and ")} (2018 data)`;
  return line;
}
