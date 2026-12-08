// The Skincare tab: search for a product you own, then see cheaper products of
// the same type that share its key ingredients.
import { checkIngredients, describeAvoidList, loadAvoidList, onAvoidListChange, personalWarning } from "./avoid-list.js?v=515d1ce";
import { animalTestingBadge, ingredientCheck, ingredientList } from "./product-details.js?v=515d1ce";
import { parsePaidPrice, savingsLabel } from "./savings.js?v=515d1ce";
import { loadGentleOnly, loadSkincareMaxPrice, saveGentleOnly, saveSkincareMaxPrice } from "./skincare-choices.js?v=515d1ce";
import { findSkincareDupes, searchSkincare } from "./skincare-match.js?v=515d1ce";
import { skincareProducts } from "./skincare-products.js?v=515d1ce";

// The picked product is remembered for this tab, so switching to Makeup and
// back keeps it.
const SELECTED_STORAGE = "shadeFinder.skincareProduct";

const searchInput = document.getElementById("skincare-search");
const searchHint = document.getElementById("skincare-search-hint");
const searchResults = document.getElementById("skincare-search-results");
const selectedArea = document.getElementById("skincare-selected");
const dupesEmpty = document.getElementById("skincare-dupes-empty");
const dupesList = document.getElementById("skincare-dupes");
const gentleOnlyCheckbox = document.getElementById("skincare-gentle-only");
const maxPriceInput = document.getElementById("skincare-max-price");
const priceSummary = document.getElementById("skincare-price-summary");
const avoidNoteSummary = document.getElementById("avoid-note-summary");

let selectedProduct = null;
let avoidList = loadAvoidList();

function capitalize(word) {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function renderSearchResults() {
  const query = searchInput.value.trim();
  const found = searchSkincare(query, skincareProducts);
  searchResults.replaceChildren(
    ...found.map((product) => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "skincare-result";
      button.textContent = `${product.name} · ${product.brand} · ${capitalize(product.type)} · $${product.price}`;
      button.addEventListener("click", () => selectProduct(product));
      item.append(button);
      return item;
    }),
  );
  if (query === "") {
    searchHint.textContent = "Start typing, then tap your product in the list.";
  } else if (found.length === 0) {
    searchHint.textContent = `No products match "${query}". Try a brand, or a type like serum or sunscreen.`;
  } else {
    searchHint.textContent = "Tap your product:";
  }
}

// One product card: brand, name, type, price, and details. Dupes also say
// which key ingredients they share and how much they save.
function skincareCard(product, { label, shared, savings, underMaxPrice = null }) {
  const item = document.createElement("li");
  item.className = "product-card skincare-card";
  item.innerHTML = `
    <div class="product-info">
      <p class="skincare-label"></p>
      <p class="product-brand"></p>
      <p class="product-name"></p>
      <p class="product-meta"><span class="product-type"></span> · <span class="product-price"></span></p>
      <p class="skincare-key"></p>
      <details class="product-ingredients">
        <summary>Ingredients</summary>
        <p class="ingredients-note">Sample data until real products are added.</p>
      </details>
    </div>`;
  item.querySelector(".skincare-label").textContent = label;
  if (underMaxPrice !== null) {
    item.classList.add("product-fits");
    const fitsLabel = document.createElement("p");
    fitsLabel.className = "fits-label";
    fitsLabel.textContent = `✓ Under your $${underMaxPrice}`;
    item.querySelector(".skincare-label").before(fitsLabel);
  }
  item.querySelector(".product-brand").textContent = product.brand;
  item.querySelector(".product-name").textContent = product.name;
  item.querySelector(".product-type").textContent = capitalize(product.type);
  item.querySelector(".product-price").textContent = `$${product.price}`;
  if (savings) {
    const savingsText = document.createElement("span");
    savingsText.className = "product-savings saves";
    savingsText.textContent = savings.text;
    item.querySelector(".product-price").after(" (", savingsText, ")");
  }
  item.querySelector(".skincare-key").textContent = shared
    ? `Shares ${shared.length} of ${product.matchedAgainst} key ingredients: ${shared.join(", ")}`
    : `Key ingredients: ${product.keyIngredients.join(", ")}`;
  item.querySelector(".product-meta").after(animalTestingBadge(product.animalTesting));
  item.querySelector(".skincare-key").after(ingredientCheck(checkIngredients(product.ingredients, avoidList)));
  item
    .querySelector(".product-ingredients summary")
    .after(ingredientList(product.ingredients, { warningFor: personalWarning(avoidList), watchedName: "ingredient" }));
  return item;
}

function selectProduct(product) {
  try {
    sessionStorage.setItem(SELECTED_STORAGE, product.id);
  } catch {
    // Not remembered, but the dupes still show for this visit.
  }
  searchInput.value = product.name;
  searchResults.replaceChildren();
  searchHint.textContent = "Search again to pick a different product.";
  selectedProduct = product;
  renderSelected();
}

// Your product and its dupes, redrawn when the avoid list changes.
function renderSelected() {
  if (selectedProduct === null) {
    return;
  }
  const yours = document.createElement("ul");
  yours.className = "results-list";
  yours.append(skincareCard(selectedProduct, { label: "Your product" }));
  selectedArea.replaceChildren(yours);
  selectedArea.hidden = false;
  renderDupes();
}

function renderDupes() {
  if (selectedProduct === null) {
    return;
  }
  const gentleOnly = gentleOnlyCheckbox.checked;
  const maxPrice = parsePaidPrice(maxPriceInput.value);
  const dupes = findSkincareDupes(selectedProduct, skincareProducts, { gentleOnly, avoidList, maxPrice });
  const fittingCount = dupes.filter((dupe) => dupe.underMaxPrice).length;
  priceSummary.hidden = maxPrice === null || dupes.length === 0;
  priceSummary.textContent =
    fittingCount === 0
      ? `None of these dupes are under $${maxPrice}, so here are the closest ones.`
      : `${fittingCount} of ${dupes.length} dupes are under $${maxPrice}.`;
  dupesEmpty.hidden = dupes.length > 0;
  dupesEmpty.textContent = gentleOnly
    ? "No cheaper dupes without ingredients to watch or that you avoid. Uncheck the box above to see all dupes."
    : "Nothing cheaper of this type shares its key ingredients, so it may already be a good deal.";
  dupesList.replaceChildren(
    ...dupes.map((dupe) =>
      skincareCard(
        { ...dupe, matchedAgainst: selectedProduct.keyIngredients.length },
        {
          label: "Cheaper dupe",
          shared: dupe.sharedIngredients,
          savings: savingsLabel(dupe.price, selectedProduct.price),
          underMaxPrice: dupe.underMaxPrice ? maxPrice : null,
        },
      ),
    ),
  );
}

function restoreSelectedProduct() {
  let selectedId = null;
  try {
    selectedId = sessionStorage.getItem(SELECTED_STORAGE);
  } catch {
    return;
  }
  const product = skincareProducts.find((candidate) => candidate.id === selectedId);
  if (product) {
    selectProduct(product);
  }
}

searchInput.addEventListener("input", renderSearchResults);
gentleOnlyCheckbox.addEventListener("change", () => {
  saveGentleOnly(gentleOnlyCheckbox.checked);
  renderDupes();
});
// An empty, zero, negative, or non-number price means "any price".
maxPriceInput.addEventListener("input", () => {
  saveSkincareMaxPrice(parsePaidPrice(maxPriceInput.value));
  renderDupes();
});
// "⛔ Following your avoid list: 2 added · 1 flag off. Edit your list"
function renderAvoidNote() {
  avoidNoteSummary.textContent = describeAvoidList(avoidList);
}

onAvoidListChange((changedList) => {
  avoidList = changedList;
  renderAvoidNote();
  renderSelected();
});
renderAvoidNote();
gentleOnlyCheckbox.checked = loadGentleOnly();
maxPriceInput.value = loadSkincareMaxPrice() ?? "";
restoreSelectedProduct();
