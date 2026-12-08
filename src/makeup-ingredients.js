// "Check ingredients" on a real makeup match. The makeup database has no
// ingredient lists, so this looks the product up on Open Beauty Facts and, if
// it's there, shows its ingredients with flags and the user's avoid list. If
// it isn't, the user can read the list off a photo of the label instead.
import { avoidedIngredients, makeupWarning } from "./avoid-list.js?v=ba21351";
import { googleSearch } from "./brand-links.js?v=ba21351";
import { labelReader } from "./label-reader.js?v=ba21351";
import { searchProductsOnline } from "./online-lookup.js?v=ba21351";
import { avoidBanner, ingredientList } from "./product-details.js?v=ba21351";

// What each product line's lookup found, so the answer survives the matches
// being redrawn (saving a shade redraws them all).
const lookups = new Map();

// Lowercase letters and digits only, without accents, so "L'Oréal Paris"
// contains "L'Oreal".
function simplify(text) {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

// True when an Open Beauty Facts result is this product: the same brand, and
// every word of the product's name in the result's name. That turns down
// near misses, like Dior's Addict perfume for the Addict Lipstick, since
// another product's ingredients are worse than none. Brands are written many
// ways there ("L'OREAL NORGE AS" for L'Oréal Paris), so the brand's first word
// is enough.
export function isSameProduct(result, product) {
  const wantedBrand = simplify(product.brand);
  const firstBrandWord = simplify(product.brand.split(/\s+/)[0]);
  const foundBrand = simplify(result.brand);
  const sameBrand =
    foundBrand.includes(wantedBrand) || wantedBrand.includes(foundBrand) || (firstBrandWord.length >= 3 && foundBrand.includes(firstBrandWord));
  const foundName = simplify(`${result.brand} ${result.name}`);
  const nameWords = product.productName.split(/[^\p{L}\p{N}]+/u).map(simplify).filter(Boolean);
  return sameBrand && nameWords.every((word) => foundName.includes(word));
}

async function lookUp(product, search = searchProductsOnline) {
  try {
    const results = await search(`${product.brand} ${product.productName}`);
    const closest = results.find((result) => isSameProduct(result, product));
    return closest ? { status: "found", result: closest } : { status: "not-found" };
  } catch {
    return { status: "offline" };
  }
}

function message(className, text) {
  const line = document.createElement("p");
  line.className = className;
  line.textContent = text;
  return line;
}

function foundView(result, avoidList) {
  const view = document.createElement("div");
  view.append(
    message(
      "ingredients-note",
      result.fromLabel
        ? "Read from your label photo. Reading can miss a letter, so compare with the label."
        : `Found on Open Beauty Facts as ${result.brand} ${result.name}. Check it's the same product; anyone can edit this database.`,
    ),
  );
  if (!result.fromLabel) {
    view.append(
      message(
        "ingredients-note label-tip",
        "💡 For the most reliable flags, read the list off your own product with 📄 Read the ingredients label below. A database's list may be out of date or from an older formula.",
      ),
    );
  }
  const banner = avoidBanner(avoidedIngredients(result.ingredients, avoidList));
  if (banner) {
    view.append(banner);
  }
  const fullList = document.createElement("details");
  fullList.className = "product-ingredients";
  fullList.open = true;
  const summary = document.createElement("summary");
  summary.textContent = `All ${result.ingredients.length} ingredients`;
  fullList.append(summary, ingredientList(result.ingredients, { warningFor: makeupWarning(avoidList), watchedName: "ingredient" }));
  view.append(fullList);
  return view;
}

// A web search for this exact product's ingredient list: the brand, the
// product name in quotes so other products don't crowd it out, and
// "ingredients". It finds the brand's own page, stores, and ingredient sites.
export function ingredientsSearchUrl(product) {
  return googleSearch(`${product.brand.trim()} "${product.productName.trim()}" ingredients`);
}

// Most makeup isn't on Open Beauty Facts, and someone thinking of buying a
// match has no label to read, so this offers a search for the list online.
function notFoundView(product) {
  const view = document.createElement("div");
  view.append(
    message(
      "ingredients-note",
      "Open Beauty Facts, the free database this app checks, doesn't have this product's ingredients. Most makeup isn't in it yet.",
    ),
  );
  const link = document.createElement("a");
  link.className = "link-button find-ingredients-online";
  link.href = ingredientsSearchUrl(product);
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = "🔎 Find its ingredients online";
  link.setAttribute("aria-label", `Find the ingredients of ${product.brand} ${product.productName} online (opens in a new tab)`);
  view.append(
    link,
    message("ingredients-note", "Opens a web search in a new tab. If you have the product, you can also read them off its label below."),
  );
  return view;
}

function answerView(lookup, avoidList, product) {
  if (lookup.status === "found") {
    return foundView(lookup.result, avoidList);
  }
  if (lookup.status === "not-found") {
    return notFoundView(product);
  }
  return message("ingredients-note error", "Couldn't reach Open Beauty Facts. Check your internet and try again.");
}

// The button and, once tapped, its answer. search can be swapped in tests.
export function ingredientsCheck(product, avoidList, search) {
  const box = document.createElement("div");
  box.className = "makeup-ingredients";
  const button = document.createElement("button");
  button.type = "button";
  button.className = "secondary check-ingredients";
  button.textContent = "🔍 Check ingredients";
  button.setAttribute("aria-label", `Check ingredients of ${product.brand} ${product.productName}`);
  const answer = document.createElement("div");
  answer.setAttribute("role", "status");
  // Only shown when the database doesn't have the product.
  const reader = labelReader({
    onIngredients: (ingredients) => {
      show({ status: "found", result: { brand: product.brand, name: product.productName, ingredients, fromLabel: true } });
    },
  });

  function show(lookup) {
    lookups.set(product.lineId, lookup);
    button.disabled = false;
    button.hidden = lookup.status !== "offline";
    // Offered when the database doesn't have it, and also when it does, since
    // the user's own label is the more reliable list.
    reader.hidden = lookup.status === "offline" || lookup.result?.fromLabel === true;
    answer.replaceChildren(answerView(lookup, avoidList, product));
  }

  reader.hidden = true;
  const lookup = lookups.get(product.lineId);
  if (lookup && lookup.status !== "offline") {
    show(lookup);
  }
  button.addEventListener("click", async () => {
    button.disabled = true;
    answer.replaceChildren(message("ingredients-note", "Looking it up on Open Beauty Facts…"));
    show(await lookUp(product, search));
  });
  box.append(button, answer, reader);
  return box;
}
