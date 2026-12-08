// The "Check any product's ingredients" section of the Skincare tab: scan a
// barcode or search Open Beauty Facts by name, and show each product's
// ingredients with the ones to watch flagged.
import { loadAvoidList, onAvoidListChange } from "./avoid-list.js?v=ba21351";
import { cameraProblem, readBarcodeFromPhoto, startScanning } from "./barcode-scanner.js?v=ba21351";
import {
  addToMyProducts,
  isInMyProducts,
  loadMyProducts,
  MAX_MY_PRODUCTS,
  onMyProductsChange,
  removeFromMyProducts,
  saveMyProducts,
} from "./my-products.js?v=ba21351";
import { cleanBarcode, lookUpBarcode, searchWithFallback } from "./online-lookup.js?v=ba21351";
import { labelReader } from "./label-reader.js?v=ba21351";
import { realProductCard } from "./real-product-card.js?v=ba21351";
import { findSimilarProducts } from "./similar-products.js?v=ba21351";

const form = document.getElementById("online-lookup-form");
const input = document.getElementById("online-lookup-input");
const button = document.getElementById("online-lookup-button");
const statusText = document.getElementById("online-lookup-status");
const resultsList = document.getElementById("online-lookup-results");
const scanButton = document.getElementById("barcode-scan-button");
const camera = document.getElementById("barcode-camera");
const video = document.getElementById("barcode-video");
const cancelButton = document.getElementById("barcode-cancel");
const typedBarcode = document.getElementById("barcode-typed");
const barcodeForm = document.getElementById("barcode-form");
const barcodeInput = document.getElementById("barcode-input");
const barcodeButton = document.getElementById("barcode-button");
const barcodePhotoInput = document.getElementById("barcode-photo-input");
const similarArea = document.getElementById("similar-area");
const similarHeading = document.getElementById("similar-heading");
const similarStatus = document.getElementById("similar-status");
const similarResults = document.getElementById("similar-results");
const unreachable = "Couldn't reach the ingredient database. Check your internet connection and try again.";
let stopCamera = null;
let avoidList = loadAvoidList();
let shownProducts = [];
let shownSimilar = [];
let myProducts = loadMyProducts();

// The card's ♡ Save button, or ♥ Saved once it's in My products (tap again
// to remove it).
function saveButton(product) {
  const saved = isInMyProducts(myProducts, product);
  const button = document.createElement("button");
  button.type = "button";
  button.className = saved ? "save-button saved" : "save-button";
  button.textContent = saved ? "♥ Saved" : "♡ Save";
  button.setAttribute("aria-label", `${saved ? "Remove" : "Save"} ${product.name} ${saved ? "from" : "to"} Saved skincare`);
  button.setAttribute("aria-pressed", String(saved));
  button.addEventListener("click", () => {
    if (isInMyProducts(myProducts, product)) {
      saveMyProducts(removeFromMyProducts(myProducts, product));
      statusText.textContent = `Removed ${product.name} from Saved skincare.`;
      return;
    }
    const added = addToMyProducts(myProducts, product);
    if (added === null) {
      statusText.textContent = `Saved skincare is full (${MAX_MY_PRODUCTS}). Remove one on the Saved skincare page to save another.`;
      return;
    }
    saveMyProducts(added);
    const link = document.createElement("a");
    link.href = "my-products.html";
    link.textContent = "See Saved skincare";
    statusText.replaceChildren(`Saved ${product.name} to Saved skincare. `, link);
  });
  return button;
}

// "Shares Ceramides and Hyaluronic acid" on a similar product's card.
function sharedLine(product) {
  const line = document.createElement("p");
  line.className = "similar-shared";
  line.textContent = `Shares ${product.sharedActives.join(" and ")}`;
  return line;
}

// A looked-up product's card: Save, plus "Find similar real products".
// Similar products' own cards say what they share instead.
function onlineProductCard(product) {
  const actions = document.createElement("div");
  actions.className = "online-card-actions";
  actions.append(saveButton(product));
  if (product.sharedActives) {
    actions.prepend(sharedLine(product));
  } else {
    const similarButton = document.createElement("button");
    similarButton.type = "button";
    similarButton.className = "secondary find-similar";
    similarButton.textContent = "🔁 Find similar real products";
    similarButton.setAttribute("aria-label", `Find real products similar to ${product.name}`);
    similarButton.addEventListener("click", () => showSimilar(product));
    actions.append(similarButton);
  }
  return realProductCard(product, avoidList, actions);
}

// Shows these products' cards, remembering them so they can be redrawn when
// the avoid list changes.
function showProducts(products) {
  shownProducts = products;
  resultsList.replaceChildren(...products.map(onlineProductCard));
}

function showSimilarProducts(products) {
  shownSimilar = products;
  similarResults.replaceChildren(...products.map(onlineProductCard));
}

// What the similar products search found, in words.
function similarMessage(result) {
  if (result.actives.length === 0) {
    return "This product doesn't list any of the key ingredients the app knows (like niacinamide, retinol, or ceramides), so there's nothing to match on.";
  }
  const actives = result.actives.join(", ");
  if (result.products.length === 0) {
    return `No other ${result.type ?? "product"}s with ${actives} found in the database yet.`;
  }
  const kind = result.type
    ? `${result.type}s`
    : "products (the app couldn't tell what kind this is from its name, so they may be different kinds)";
  return `Real ${kind} that share its key ingredients (${actives}), other brands first. The database has no prices, so compare prices yourself.`;
}

async function showSimilar(product) {
  similarArea.hidden = false;
  // Label photos have no real brand, and some names already start with theirs.
  const withBrand =
    product.barcode === null || product.name.toLowerCase().includes(product.brand.toLowerCase())
      ? product.name
      : `${product.brand} ${product.name}`;
  similarHeading.textContent = `Similar to ${withBrand}`;
  similarStatus.textContent = "Looking for real products with the same key ingredients…";
  showSimilarProducts([]);
  similarHeading.focus();
  similarArea.scrollIntoView({ behavior: "smooth", block: "start" });
  try {
    const result = await findSimilarProducts(product);
    similarStatus.textContent = similarMessage(result);
    showSimilarProducts(result.products);
  } catch {
    similarStatus.textContent = unreachable;
  }
}

// What the search found, saying so when it had to drop words to find anything.
function lookupStatus(query, count, searchedFor) {
  if (count === 0) {
    return `No products with an ingredient list found for "${query}". Try just the brand name, or check the spelling.`;
  }
  const found = `${count} ${count === 1 ? "product" : "products"} with ingredient lists`;
  if (searchedFor !== query) {
    return `"${query}" isn't in the database yet, so here are ${found} for "${searchedFor}". Tap Source on any flag to see where it comes from.`;
  }
  return `Found ${found}. Tap Source on any flag to see where it comes from.`;
}

async function lookUp(event) {
  event.preventDefault();
  const query = input.value.trim().replace(/\s+/g, " ");
  if (query === "") {
    statusText.textContent = "Type a product name first.";
    return;
  }
  button.disabled = true;
  statusText.textContent = `Searching the internet for "${query}"…`;
  showProducts([]);
  try {
    const { products, searchedFor } = await searchWithFallback(query);
    statusText.textContent = lookupStatus(query, products.length, searchedFor);
    showProducts(products);
  } catch {
    statusText.textContent = unreachable;
  } finally {
    button.disabled = false;
  }
}

// What a barcode lookup found, pointing to the name search when it found
// nothing useful.
function barcodeStatus(barcode, result) {
  if (result.status === "found") {
    return `Found barcode ${barcode}. Tap Source on any flag to see where it comes from.`;
  }
  if (result.status === "no-ingredients") {
    return `${result.name} (barcode ${barcode}) is in the database, but without an ingredient list yet. Try searching by name below.`;
  }
  return `Barcode ${barcode} isn't in the database yet. Try searching by the product's name below.`;
}

async function showBarcode(barcode) {
  barcodeButton.disabled = true;
  statusText.textContent = `Looking up barcode ${barcode}…`;
  showProducts([]);
  try {
    const result = await lookUpBarcode(barcode);
    statusText.textContent = barcodeStatus(barcode, result);
    if (result.status === "found") {
      showProducts([result.product]);
    }
  } catch {
    statusText.textContent = unreachable;
  } finally {
    barcodeButton.disabled = false;
  }
}

function closeCamera() {
  stopCamera?.();
  stopCamera = null;
  camera.hidden = true;
  scanButton.hidden = false;
}

async function openCamera() {
  scanButton.hidden = true;
  camera.hidden = false;
  statusText.textContent = "Starting the camera…";
  showProducts([]);
  try {
    stopCamera = await startScanning(video, (barcode) => {
      closeCamera();
      showBarcode(barcode);
    });
    statusText.textContent = "";
  } catch (error) {
    closeCamera();
    statusText.textContent = cameraProblem(error);
    typedBarcode.open = true;
  }
}

// Reads the barcode in a photo the user picked and looks it up. When there's
// no barcode it can find, it says how to take a better photo and opens the
// type-the-number box.
async function lookUpBarcodePhoto() {
  const file = barcodePhotoInput.files[0];
  barcodePhotoInput.value = "";
  if (!file) {
    return;
  }
  closeCamera();
  showProducts([]);
  if (!file.type.startsWith("image/")) {
    statusText.textContent = "That file isn't a photo. Choose a JPG, PNG, or HEIC picture of the barcode.";
    return;
  }
  statusText.textContent = "Reading the barcode in your photo…";
  let barcode;
  try {
    barcode = await readBarcodeFromPhoto(file);
  } catch {
    statusText.textContent =
      "Couldn't read that photo. Check your internet connection and try again, or type the barcode number instead.";
    typedBarcode.open = true;
    return;
  }
  const cleaned = barcode ? cleanBarcode(barcode) : null;
  if (!cleaned) {
    statusText.textContent =
      "No barcode found in that photo. Get close so the barcode fills more of the picture, keep it flat and in focus, or type the number instead.";
    typedBarcode.open = true;
    return;
  }
  showBarcode(cleaned);
}

function lookUpTypedBarcode(event) {
  event.preventDefault();
  const barcode = cleanBarcode(barcodeInput.value);
  if (!barcode) {
    showProducts([]);
    statusText.textContent = "A barcode number is 8 to 14 digits. Check the digits under the lines and try again.";
    return;
  }
  showBarcode(barcode);
}

form.addEventListener("submit", (event) => {
  closeCamera();
  lookUp(event);
});
scanButton.addEventListener("click", openCamera);
cancelButton.addEventListener("click", () => {
  closeCamera();
  statusText.textContent = "";
});
barcodeForm.addEventListener("submit", lookUpTypedBarcode);
barcodePhotoInput.addEventListener("change", lookUpBarcodePhoto);
// Products from a label photo have no barcode, so the name typed (or the time
// it was read) tells them apart in My products.
document.getElementById("label-reader-slot").append(
  labelReader({
    askName: true,
    onIngredients: (ingredients, name) => {
      closeCamera();
      const readAt = new Date().toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
      showProducts([{ barcode: null, name: name || `Label photo, ${readAt}`, brand: "From your label", imageUrl: null, ingredients }]);
      statusText.textContent = "Here's what your label lists, checked against your avoid list.";
    },
  }),
);
onAvoidListChange((changedList) => {
  avoidList = changedList;
  showProducts(shownProducts);
  showSimilarProducts(shownSimilar);
});
onMyProductsChange((changedProducts) => {
  myProducts = changedProducts;
  showProducts(shownProducts);
  showSimilarProducts(shownSimilar);
});
