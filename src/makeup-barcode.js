// Scanning a makeup product's barcode on the Makeup tab. Open Beauty Facts
// names the product (and often lists its ingredients); barcodes don't hold
// colors, so the shade's color comes from the makeup color data when the
// scanned name includes a shade it knows, like "Soft Matte Lip Cream London".
import { avoidedIngredients, makeupWarning } from "./avoid-list.js";
import { cameraProblem, startScanning } from "./barcode-scanner.js";
import { cleanBarcode, lookUpBarcode } from "./online-lookup.js";
import { avoidBanner, ingredientList } from "./product-details.js";

const unreachable = "Couldn't reach the product database. Check your internet connection and try again.";

// Lowercase words only, accents removed, padded with spaces so " london "
// matches the whole word and not part of "londoner".
function words(text) {
  const plain = String(text ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  return ` ${plain} `;
}

// A shade name worth matching on: it has a word of 3 or more letters (not
// counting "shade"), so a bare "01" or "Shade 2" can't match by accident.
function isDistinctShade(shade) {
  return /[a-z]{3,}/i.test(shade.replace(/\bshade\b/i, ""));
}

// The color data's shade for a scanned product, or null: the same brand,
// a shade name that appears whole in the scanned name, and at least one word
// of the product's own name too. The best match shares the most name words.
export function findScannedShade(scanned, products) {
  const scannedText = words(`${scanned.brand} ${scanned.name}`);
  let best = null;
  let bestScore = 0;
  for (const product of products) {
    if (!product.shade || !isDistinctShade(product.shade)) {
      continue;
    }
    const brandWord = words(product.brand).trim().split(" ")[0];
    if (brandWord.length < 2 || !scannedText.includes(` ${brandWord} `) || !scannedText.includes(words(product.shade))) {
      continue;
    }
    const nameWords = words(product.productName).trim().split(" ").filter((word) => word.length >= 3);
    const score = nameWords.filter((word) => scannedText.includes(` ${word} `)).length;
    if (score > bestScore || (score === bestScore && score > 0 && product.shade.length > best.shade.length)) {
      best = product;
      bestScore = score;
    }
  }
  return bestScore > 0 ? best : null;
}

// The scanned product's card: photo, brand, name, and (when the database has
// them) its ingredients with makeup flags and the user's makeup avoid list.
function scannedCard(product, avoidList) {
  const card = document.createElement("div");
  card.className = "product-card scanned-card";
  if (product.imageUrl) {
    const photo = document.createElement("img");
    photo.className = "product-photo";
    photo.src = product.imageUrl;
    photo.alt = product.name;
    photo.addEventListener("error", () => photo.remove());
    card.append(photo);
  }
  const info = document.createElement("div");
  info.className = "product-info";
  const brand = document.createElement("p");
  brand.className = "product-brand";
  brand.textContent = product.brand;
  const name = document.createElement("p");
  name.className = "product-name";
  name.textContent = product.name;
  info.append(brand, name);
  if (product.ingredients?.length) {
    const banner = avoidBanner(avoidedIngredients(product.ingredients, avoidList));
    if (banner) {
      info.append(banner);
    }
    const list = document.createElement("details");
    list.className = "product-ingredients";
    const summary = document.createElement("summary");
    summary.textContent = `All ${product.ingredients.length} ingredients`;
    list.append(summary, ingredientList(product.ingredients, { warningFor: makeupWarning(avoidList), watchedName: "ingredient" }));
    info.append(list);
  } else {
    const none = document.createElement("p");
    none.className = "ingredients-note";
    none.textContent = "The database doesn't list its ingredients yet.";
    info.append(none);
  }
  card.append(info);
  return card;
}

// Wires up the scanner in the Makeup tab. getAvoidList gives the makeup
// avoid list; onScanned(product, shade) is called with what was found, where
// shade is the matching color data entry or null. lookUp can be swapped in
// tests.
export function setUpMakeupBarcode({ getAvoidList, products, onScanned, lookUp = lookUpBarcode }) {
  const scanButton = document.getElementById("makeup-scan-button");
  const camera = document.getElementById("makeup-barcode-camera");
  const video = document.getElementById("makeup-barcode-video");
  const cancelButton = document.getElementById("makeup-barcode-cancel");
  const typed = document.getElementById("makeup-barcode-typed");
  const form = document.getElementById("makeup-barcode-form");
  const input = document.getElementById("makeup-barcode-input");
  const status = document.getElementById("makeup-barcode-status");
  const result = document.getElementById("makeup-barcode-result");
  let stopCamera = null;

  function closeCamera() {
    stopCamera?.();
    stopCamera = null;
    camera.hidden = true;
    scanButton.hidden = false;
  }

  async function showBarcode(barcode) {
    status.textContent = `Looking up barcode ${barcode}…`;
    result.replaceChildren();
    let found;
    try {
      found = await lookUp(barcode);
    } catch {
      status.textContent = unreachable;
      return;
    }
    if (found.status === "not-found") {
      status.textContent = `Barcode ${barcode} isn't in the database yet. Add a photo of the makeup above and tap its color to see matches.`;
      return;
    }
    const product =
      found.status === "found" ? found.product : { name: found.name, brand: found.brand, imageUrl: null, ingredients: [] };
    const shade = findScannedShade(product, products);
    // Some entries have no brand; the matched shade knows it.
    product.brand = product.brand || shade?.brand || "";
    status.textContent = shade
      ? `Found it: ${shade.brand} ${shade.name}. Its matches from other brands are below, no photo needed.`
      : "Found the product, but not its shade's color. Add a photo of the makeup above and tap its color to see matches.";
    result.replaceChildren(scannedCard(product, getAvoidList()));
    onScanned(product, shade);
  }

  scanButton.addEventListener("click", async () => {
    scanButton.hidden = true;
    camera.hidden = false;
    status.textContent = "Starting the camera…";
    result.replaceChildren();
    try {
      stopCamera = await startScanning(video, (barcode) => {
        closeCamera();
        showBarcode(barcode);
      });
      status.textContent = "";
    } catch (error) {
      closeCamera();
      status.textContent = cameraProblem(error);
      typed.open = true;
    }
  });
  cancelButton.addEventListener("click", () => {
    closeCamera();
    status.textContent = "";
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const barcode = cleanBarcode(input.value);
    if (!barcode) {
      status.textContent = "A barcode number is 8 to 14 digits. Check the digits under the lines and try again.";
      return;
    }
    closeCamera();
    showBarcode(barcode);
  });

  // Clears the scanned product, for "Start over" and a new photo's product.
  return function clearScan() {
    closeCamera();
    status.textContent = "";
    result.replaceChildren();
    input.value = "";
  };
}
