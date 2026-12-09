import { brandCheckLinks } from "./brand-links.js?v=d05706c";
import { forgetSearch, recallSearch, rememberSearch } from "./current-search.js?v=d05706c";
import {
  averageColor,
  colorDistance,
  colorName,
  couldBeLipstickOrBlush,
  findClosestProducts,
  hexToRgb,
  looksLikePackaging,
  rgbToHex,
  startingSpot,
  typicalHex,
} from "./color.js?v=d05706c";
import { renderIdentification } from "./identification-view.js?v=d05706c";
import { correctForWhite, lightTint, whiteSpotProblem } from "./lighting.js?v=d05706c";
import { identifyProduct, IdentifyError } from "./identify.js?v=d05706c";
import { needsSetup } from "./setup.js?v=d05706c";
import { photoProblem } from "./photo-quality.js?v=d05706c";
import { hasPreferences, loadPreferences, preferenceFitPercent, savePreferences } from "./preferences.js?v=d05706c";
import { describeAvoidList, loadAvoidList, makeupPart } from "./avoid-list.js?v=d05706c";
import { HIDE_REASONS, hideProduct, isHidden, loadHiddenProducts, showProductAgain, storeHiddenProducts } from "./hidden-products.js?v=d05706c";
import { setUpMakeupBarcode } from "./makeup-barcode.js?v=d05706c";
import { describeDifference } from "./shade-difference.js?v=d05706c";
import { readingSize, SAMPLE_RADIUS, tappedColor } from "./shade-reading.js?v=d05706c";
import { shopLinksLine } from "./shop-links.js?v=d05706c";
import { LOOKS, loadPalette, PALETTE_CATEGORIES, paletteColors, paletteMatch, palettePicks } from "./palette.js?v=d05706c";
import { ingredientsCheck } from "./makeup-ingredients.js?v=d05706c";
import { priceInDollars, priceText, productPhoto, productTags } from "./product-details.js?v=d05706c";
import { products } from "./products.js?v=d05706c";
import { addRecentProduct, loadRecentProducts, storeRecentProducts } from "./recent-products.js?v=d05706c";
import { isSaved, loadSavedShades, storeSavedShades, toggleSavedShade } from "./saved-shades.js?v=d05706c";
import { parsePaidPrice, savingsLabel } from "./savings.js?v=d05706c";
import { loadSortChoice, saveSortChoice, sortMatches } from "./sorting.js?v=d05706c";
import { showSavedCount } from "./side-menu.js?v=d05706c";
import { splitSwatch } from "./swatch.js?v=d05706c";
import { renderTopMatches, topMatchesHeading } from "./top-matches.js?v=d05706c";

// A first-time visitor answers three quick questions before anything else.
if (needsSetup()) {
  location.replace("setup.html");
}

// How much the close-up of the tapped spot is magnified.
const CLOSE_UP_ZOOM = 3;
const API_KEY_STORAGE = "shadeFinder.apiKey";
const MAX_MATCHES = 6;
const NO_PHOTO_RESULTS_TEXT = "Your matches will show up here after you add a photo and tap a shade.";
const NO_PHOTO_STATUS_TEXT = "Add a photo to see what product it might be.";

const photoInput = document.getElementById("photo-input");
const uploadError = document.getElementById("upload-error");
const photoArea = document.getElementById("photo-area");
const startOverButton = document.getElementById("start-over");
const addAnotherButton = document.getElementById("add-another");
const recentProductsSection = document.getElementById("recent-products");
const recentList = document.getElementById("recent-list");
const uploadHeading = document.getElementById("upload-heading");
const photoWarning = document.getElementById("photo-warning");
const canvas = document.getElementById("photo-canvas");
const sampleMarker = document.getElementById("sample-marker");
const pickedSwatch = document.getElementById("picked-swatch");
const pickedName = document.getElementById("picked-name");
const pickedZoom = document.getElementById("picked-zoom");
const packagingTip = document.getElementById("packaging-tip");
const fixLightingButton = document.getElementById("fix-lighting");
const undoLightingButton = document.getElementById("undo-lighting");
const lightingStatus = document.getElementById("lighting-status");
const whiteMarker = document.getElementById("white-marker");
const pickedCorrected = document.getElementById("picked-corrected");
const LIGHTING_HINT = lightingStatus.textContent.trim();
const categorySelect = document.getElementById("category-select");
const sortSelect = document.getElementById("sort-select");
const resultsEmpty = document.getElementById("results-empty");
const resultsList = document.getElementById("results-list");
const keyForm = document.getElementById("ai-key-form");
const keyInput = document.getElementById("ai-key-input");
const keyRemoveButton = document.getElementById("ai-key-remove");
const keyStatus = document.getElementById("ai-key-status");
const identificationStatus = document.getElementById("identification-status");
const identificationResult = document.getElementById("identification-result");
const brandInput = document.getElementById("brand-input");
const paidPriceInput = document.getElementById("paid-price-input");
const maxPriceInput = document.getElementById("pref-max-price");
const paletteFirstCheckbox = document.getElementById("pref-palette-first");
const paletteHint = document.getElementById("palette-preference-hint");
const paletteNote = document.getElementById("palette-note");
const paletteNoteText = document.getElementById("palette-note-text");
const paletteNotePicks = document.getElementById("palette-note-picks");
const resultsHeading = document.getElementById("results-heading");
const topMatchesCard = document.getElementById("top-matches");
const topMatchesTitle = document.getElementById("top-matches-heading");
const topMatchesNote = document.getElementById("top-matches-note");
const topMatchesList = document.getElementById("top-matches-list");
const seeAllMatchesButton = document.getElementById("see-all-matches");
// The looks and colors picked on the Analysis tab.
const palette = loadPalette();
const hiddenStatus = document.getElementById("hidden-status");
const hiddenProductsPanel = document.getElementById("hidden-products");
const hiddenSummary = document.getElementById("hidden-summary");
const hiddenList = document.getElementById("hidden-list");
const preferencesSummary = document.getElementById("preferences-summary");
const colorGuess = document.getElementById("color-guess");
const colorGuessNote = document.getElementById("color-guess-note");
const guessFeedback = document.getElementById("guess-feedback");
const avoidNoteSummary = document.getElementById("avoid-note-summary");
// The makeup part of the user's ⛔ My ingredients to avoid list.
const avoidList = makeupPart(loadAvoidList());
const brandCheck = document.getElementById("brand-check");
const brandCheckHeading = document.getElementById("brand-check-heading");
const brandCheckLinkList = document.getElementById("brand-check-links");

const context = canvas.getContext("2d", { willReadFrequently: true });
let pickedColor = null;
let latestIdentification = 0;
let originalPhotoSize = null;
let pickedSpot = null;
// The color of the white spot the user tapped to fix the lighting, or null.
let whiteSpot = null;
// True after "Fix the lighting" until the user taps something white.
let choosingWhite = false;
// The user's answer to the color guess: null (not answered), "confirmed", or
// "asking" (they said no, so the app asks what it is).
let guessAnswer = null;
// True when the Product type was set by answering the guess, so a new photo
// puts it back to All products instead of hiding other kinds of makeup.
let categoryFromGuess = false;
// The last ♡ Save tap, so its card can say where the shade went (or that it
// was removed) even after the matches are redrawn: { productId, saved }.
let saveNote = null;
const PRODUCT_TYPES = ["lipstick", "foundation", "blush"];
let recentProducts = loadRecentProducts();
let savedShades = loadSavedShades();
let hiddenProducts = loadHiddenProducts();
// The product just hidden, for Undo; cleared once it's shown again.
let lastHidden = null;

// Browser storage can be blocked (for example in private windows), so the app
// still works without it; the key just won't be remembered.
function loadApiKey() {
  try {
    return localStorage.getItem(API_KEY_STORAGE) ?? "";
  } catch {
    return "";
  }
}

function saveApiKey(apiKey) {
  try {
    if (apiKey) {
      localStorage.setItem(API_KEY_STORAGE, apiKey);
    } else {
      localStorage.removeItem(API_KEY_STORAGE);
    }
  } catch {
    // Not remembered, but the key in the box still works for this visit.
  }
}

function currentApiKey() {
  return keyInput.value.trim() || loadApiKey();
}

function showKeyStatus() {
  const hasKey = currentApiKey() !== "";
  keyRemoveButton.hidden = !hasKey;
  keyStatus.textContent = hasKey
    ? "Key saved. New photos will be identified by AI."
    : "No key yet. Without one, you can still match by color.";
}

function showError(message) {
  uploadError.textContent = message;
  uploadError.hidden = false;
}

function loadImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("unreadable image"));
    image.src = source;
  });
}

async function handlePhoto(file) {
  uploadError.hidden = true;
  if (!file) {
    return;
  }
  if (!file.type.startsWith("image/")) {
    showError("That file isn't a photo. Please choose a JPG, PNG, or HEIC image.");
    return;
  }

  const photoUrl = URL.createObjectURL(file);
  let image;
  try {
    image = await loadImage(photoUrl);
  } catch {
    showError("We couldn't open that photo. Try a different one, or take a new picture.");
    return;
  } finally {
    URL.revokeObjectURL(photoUrl);
  }

  const drawnSize = readingSize(image.width, image.height);
  canvas.width = drawnSize.width;
  canvas.height = drawnSize.height;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  photoArea.hidden = false;
  originalPhotoSize = { width: image.width, height: image.height };

  resetGuessAnswer();
  resetLighting();
  saveNote = null;
  // Start from the middle, or from the most colorful spot near it when the
  // middle looks like packaging, so the first result is usually the makeup.
  const start = startingSpot(context.getImageData(0, 0, canvas.width, canvas.height), SAMPLE_RADIUS);
  pickShade(start.x, start.y, { x: Math.floor(canvas.width / 2), y: Math.floor(canvas.height / 2) });
  identifyPhoto();
  // Bring the top matches on screen with as much of the photo as fits above
  // them; on a phone they start several screens down.
  topMatchesCard.scrollIntoView({ behavior: "smooth", block: "end" });
}

async function identifyPhoto() {
  identificationResult.replaceChildren();
  identificationStatus.hidden = false;
  identificationStatus.classList.remove("error");

  const apiKey = currentApiKey();
  if (!apiKey) {
    // Without a key, the color-based guess from renderResults stands in.
    identificationStatus.hidden = true;
    return;
  }

  // If a newer photo is added while this one is being identified, drop the older answer.
  const identificationId = ++latestIdentification;
  identificationStatus.textContent = "Identifying your product… this can take up to a minute.";
  const photoJpegBase64 = canvas.toDataURL("image/jpeg", 0.85).split(",")[1];
  try {
    const result = await identifyProduct(apiKey, photoJpegBase64);
    if (identificationId !== latestIdentification) {
      return;
    }
    identificationStatus.hidden = true;
    renderIdentification(identificationResult, result);
  } catch (error) {
    if (identificationId !== latestIdentification) {
      return;
    }
    identificationStatus.classList.add("error");
    identificationStatus.textContent =
      error instanceof IdentifyError ? error.message : "Something went wrong. Please try again.";
  }
}

function showPhotoWarning(imageData, focus) {
  const problem = photoProblem(imageData, originalPhotoSize.width, originalPhotoSize.height, focus);
  photoWarning.hidden = problem === null;
  photoWarning.textContent = problem ?? "";
}

// Draws a magnified view around the tapped spot, with a ring showing the
// area the color was averaged from, so a tap on the packaging is easy to spot.
function showCloseUp(x, y) {
  const zoomContext = pickedZoom.getContext("2d");
  const sourceSize = pickedZoom.width / CLOSE_UP_ZOOM;
  zoomContext.imageSmoothingEnabled = false;
  zoomContext.clearRect(0, 0, pickedZoom.width, pickedZoom.height);
  zoomContext.drawImage(
    canvas,
    x - sourceSize / 2,
    y - sourceSize / 2,
    sourceSize,
    sourceSize,
    0,
    0,
    pickedZoom.width,
    pickedZoom.height,
  );
  zoomContext.strokeStyle = "white";
  zoomContext.lineWidth = 2;
  zoomContext.beginPath();
  zoomContext.arc(pickedZoom.width / 2, pickedZoom.height / 2, SAMPLE_RADIUS * CLOSE_UP_ZOOM, 0, Math.PI * 2);
  zoomContext.stroke();
}

// Reads the color at (x, y) and shows matches for it. Photo warnings (dark,
// blurry, shine) are judged around warningFocus, which is the same spot except
// for a new photo, where they're judged at the middle the user framed.
function pickShade(x, y, warningFocus = { x, y }) {
  pickedSpot = { x, y };
  const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
  const readColor = tappedColor(imageData, x, y);
  pickedColor = whiteSpot ? correctForWhite(readColor, whiteSpot) : readColor;
  pickedCorrected.hidden = whiteSpot === null;
  showPhotoWarning(imageData, warningFocus);

  pickedSwatch.style.background = rgbToHex(pickedColor);
  const name = colorName(pickedColor);
  pickedName.textContent = name;
  showCloseUp(x, y);
  packagingTip.hidden = !looksLikePackaging(pickedColor);
  packagingTip.textContent = `That reads as ${name}, which is often the case, cap, or background. If you didn't tap the makeup, tap the product itself.`;

  sampleMarker.style.left = `${(x / canvas.width) * 100}%`;
  sampleMarker.style.top = `${(y / canvas.height) * 100}%`;
  sampleMarker.hidden = false;

  renderResults();
}

// The "What matters to you?" choices, with the looks and colors picked on
// the Analysis tab for "My palette first".
function currentPreferences() {
  const maxPrice = Number(maxPriceInput.value);
  return {
    // An empty, zero, or negative price means "any price".
    maxPrice: maxPriceInput.value !== "" && maxPrice > 0 ? maxPrice : null,
    paletteFirst: paletteFirstCheckbox.checked,
    palette,
  };
}

function showPreferences(preferences) {
  maxPriceInput.value = preferences.maxPrice ?? "";
  paletteFirstCheckbox.checked = preferences.paletteFirst;
  const colors = paletteColors(palette);
  paletteFirstCheckbox.disabled = colors.length === 0;
  paletteHint.replaceChildren();
  const link = document.createElement("a");
  link.href = "analysis.html";
  link.textContent = colors.length === 0 ? "Pick your looks and colors" : "Change them";
  paletteHint.append(
    colors.length === 0 ? "" : `Your palette: ${colors.join(", ")}. `,
    link,
    colors.length === 0 ? " on the Analysis tab to use this." : " on the Analysis tab.",
  );
}

// Under the color guess: whether the guessed lipstick or blush fits the
// user's palette, naming the look it fits, or, when it doesn't, a few real
// picks of the same type in the palette color closest to it.
function renderPaletteNote(productType) {
  const colors = paletteColors(palette);
  const guessed = colorName(pickedColor);
  paletteNote.hidden = colors.length === 0 || !PALETTE_CATEGORIES.includes(productType);
  paletteNotePicks.replaceChildren();
  if (paletteNote.hidden) {
    return;
  }
  if (colors.includes(guessed)) {
    const look = LOOKS.find((candidate) => palette.looks.includes(candidate.id) && candidate.colors.includes(guessed));
    paletteNoteText.textContent = `✨ This ${guessed} ${productType} fits your ${look ? `${look.label} look` : "palette"}.`;
    return;
  }
  const nearest = [...colors].sort(
    (a, b) => colorDistance(pickedColor, hexToRgb(typicalHex(a))) - colorDistance(pickedColor, hexToRgb(typicalHex(b))),
  )[0];
  const picks = palettePicks({ looks: [], colors: [nearest] }, products.filter((product) => product.category === productType), {
    isHidden: (product) => isHidden(hiddenProducts, product.lineId),
  })[0].products;
  paletteNoteText.textContent = `Not in your palette. Here are ${picks.length} ${nearest} ${productType}s that are:`;
  paletteNotePicks.replaceChildren(
    ...picks.map((product) => {
      const item = document.createElement("li");
      const swatch = document.createElement("span");
      swatch.className = "palette-swatch small";
      swatch.style.background = product.shadeHex;
      swatch.setAttribute("aria-hidden", "true");
      const text = document.createElement("span");
      text.textContent = `${product.brand} ${product.name} · ${priceText(product)}`;
      item.append(swatch, text);
      return item;
    }),
  );
}

// Orders matches by how many checked preferences they meet, keeping
// closest-first order among equal fits, so fitting products aren't cut off
// by the limit.
function orderByPreferences(closeMatches, preferences) {
  if (!hasPreferences(preferences)) {
    preferencesSummary.hidden = true;
    return closeMatches.slice(0, MAX_MATCHES).map((product) => ({ ...product, fitPercent: null, fits: false }));
  }
  const shown = closeMatches
    .map((product) => {
      const fitPercent = preferenceFitPercent(product, preferences);
      return { ...product, fitPercent, fits: fitPercent === 100 };
    })
    .sort((a, b) => b.fitPercent - a.fitPercent)
    .slice(0, MAX_MATCHES);

  const fittingShown = shown.filter((product) => product.fits).length;
  preferencesSummary.hidden = shown.every((product) => product.fitPercent === null);
  preferencesSummary.textContent =
    fittingShown === 0
      ? "None of the close matches fit everything you checked, so here are the closest ones."
      : `${fittingShown} of ${shown.length} matches fit what matters to you.`;
  return shown;
}

function feedbackButton(label, className, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = label;
  button.addEventListener("click", onClick);
  return button;
}

// Sets the Product type from the user's answer and shows the guess as confirmed.
function confirmProductType(productType) {
  if (categorySelect.value !== productType) {
    categorySelect.value = productType;
    categoryFromGuess = true;
  }
  guessAnswer = "confirmed";
  renderResults();
}

// Clears the answer for a new product, and the Product type if the answer set it.
function resetGuessAnswer() {
  guessAnswer = null;
  if (categoryFromGuess) {
    categorySelect.value = "all";
    categoryFromGuess = false;
  }
}

// Under the guess: "Is this right? ✓ Yes / ✗ No", then either a Change link
// once confirmed, or "What is it?" with a button for each product type.
function renderGuessFeedback(productType) {
  guessFeedback.replaceChildren();
  guessFeedback.hidden = false;
  if (guessAnswer === "asking") {
    const types = document.createElement("div");
    types.className = "guess-types";
    for (const type of PRODUCT_TYPES) {
      types.append(
        feedbackButton(type.charAt(0).toUpperCase() + type.slice(1), "secondary guess-type", () => confirmProductType(type)),
      );
    }
    const hint = document.createElement("p");
    hint.className = "hint";
    hint.textContent = "If the color looks wrong too, tap right on the makeup in your photo.";
    guessFeedback.append(types, hint);
  } else if (guessAnswer === "confirmed") {
    guessFeedback.append(
      feedbackButton("Change", "secondary guess-change", () => {
        guessAnswer = "asking";
        renderResults();
      }),
    );
  } else {
    const question = document.createElement("span");
    question.className = "guess-question";
    question.textContent = "Is this right?";
    guessFeedback.append(
      question,
      feedbackButton("✓ Yes, that's it", "secondary guess-yes", () => confirmProductType(productType)),
      feedbackButton("✗ No", "secondary guess-no", () => {
        guessAnswer = "asking";
        renderResults();
      }),
    );
  }
}

// "Lipstick" and "Blush" buttons, plus "Something else" for the other types.
function renderLipstickOrBlushQuestion() {
  guessFeedback.replaceChildren();
  guessFeedback.hidden = false;
  const types = document.createElement("div");
  types.className = "guess-types";
  types.append(
    feedbackButton("Lipstick", "secondary guess-type", () => confirmProductType("lipstick")),
    feedbackButton("Blush", "secondary guess-type", () => confirmProductType("blush")),
    feedbackButton("Something else", "secondary guess-other", () => {
      guessAnswer = "asking";
      renderResults();
    }),
  );
  guessFeedback.append(types);
}

// Returns the question the guess is asking, if any, so the top matches card
// can ask it too: "lipstick-or-blush", "what-is-it", or null.
function renderColorGuess(matches) {
  paletteNote.hidden = true;
  const showGuess = pickedColor !== null && currentApiKey() === "";
  colorGuess.hidden = !showGuess;
  colorGuessNote.hidden = !showGuess;
  guessFeedback.hidden = true;
  if (!showGuess) {
    return null;
  }
  if (guessAnswer === "asking") {
    colorGuess.textContent = "Sorry about that. What is it?";
    colorGuessNote.hidden = true;
    renderGuessFeedback(null);
    return "what-is-it";
  }
  if (matches.length === 0) {
    colorGuess.textContent = "I'm not sure what this is. Try tapping right on the product's color.";
    return null;
  }
  const closest = matches[0];
  // Color can't tell a lipstick from a blush, so ask rather than guess wrong.
  if (categorySelect.value === "all" && guessAnswer === null && couldBeLipstickOrBlush(matches)) {
    colorGuess.textContent = `This ${colorName(pickedColor)} color could be a lipstick or a blush. Which is it?`;
    renderLipstickOrBlushQuestion();
    return "lipstick-or-blush";
  }
  const productType = categorySelect.value === "all" ? closest.category : categorySelect.value;
  const brand = brandInput.value.trim();
  const fromBrand = brand ? ` from ${brand}` : "";
  const description = `${colorName(pickedColor)} ${productType}${fromBrand}, close to ${closest.name} by ${closest.brand}`;
  colorGuess.textContent =
    guessAnswer === "confirmed" ? `✓ Confirmed: a ${description}.` : `I think this might be a ${description}.`;
  renderGuessFeedback(productType);
  renderPaletteNote(productType);
  return null;
}

function renderBrandCheck() {
  const brand = brandInput.value.trim();
  brandCheck.hidden = brand === "";
  brandCheckLinkList.replaceChildren();
  if (brand === "") {
    return;
  }
  brandCheckHeading.textContent = `Check ${brand}`;
  for (const link of brandCheckLinks(brand)) {
    const item = document.createElement("li");
    const anchor = document.createElement("a");
    anchor.href = link.url;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    anchor.textContent = link.label;
    item.append(anchor, ` on ${link.source}`);
    brandCheckLinkList.append(item);
  }
}

function renderResults() {
  resultsList.replaceChildren();
  if (!pickedColor) {
    resultsEmpty.hidden = false;
    resultsEmpty.textContent = NO_PHOTO_RESULTS_TEXT;
    preferencesSummary.hidden = true;
    renderColorGuess([]);
    topMatchesList.replaceChildren();
    return;
  }

  const shownProducts = products.filter((product) => !isHidden(hiddenProducts, product.lineId));
  const closeMatches = findClosestProducts(pickedColor, shownProducts, {
    category: categorySelect.value,
    excludeBrand: brandInput.value,
    limit: Infinity,
  });
  const question = renderColorGuess(closeMatches);
  const matches = sortMatches(orderByPreferences(closeMatches, currentPreferences()), sortSelect.value);
  renderTopMatchesCard(matches, question);
  resultsEmpty.hidden = matches.length > 0;
  resultsEmpty.textContent =
    "No close matches for this shade yet. Try tapping a different spot, or pick another product type.";

  const paidPrice = parsePaidPrice(paidPriceInput.value);
  for (const product of matches) {
    const item = document.createElement("li");
    item.className = "product-card";
    item.dataset.matchId = product.id;
    item.innerHTML = `
      <div class="product-info">
        <p class="product-brand"></p>
        <p class="product-name"></p>
        <p class="product-meta"><span class="product-price"></span> · <span class="product-match"></span></p>
      </div>`;
    item.prepend(
      splitSwatch(rgbToHex(pickedColor), product.shadeHex, `Your color next to ${product.name}`, {
        className: "product-image",
        withLabels: true,
      }),
    );
    const info = item.querySelector(".product-info");
    const photo = productPhoto(product);
    if (photo) {
      info.prepend(photo);
    }
    info.append(ingredientsCheck(product, avoidList), saveButton(product));
    if (saveNote?.productId === product.id) {
      info.append(saveStatus(product, saveNote.saved));
    }
    item.append(cardMenu(product));
    item.querySelector(".product-brand").textContent = product.brand;
    item.querySelector(".product-name").textContent = product.name;
    item.querySelector(".product-price").textContent = priceText(product);
    item.querySelector(".product-match").textContent = `${product.match}% match`;
    const dollars = priceInDollars(product);
    const savings = dollars === null ? null : savingsLabel(dollars, paidPrice);
    if (savings) {
      const savingsText = document.createElement("span");
      savingsText.className = savings.saves ? "product-savings saves" : "product-savings";
      savingsText.textContent = savings.text;
      item.querySelector(".product-price").after(" (", savingsText, ")");
    }
    if (product.fitPercent !== null) {
      const fitPercent = document.createElement("span");
      fitPercent.className = "product-fit-percent";
      fitPercent.textContent = `${product.fitPercent}% preferences matched`;
      item.querySelector(".product-meta").append(" · ", fitPercent);
    }
    const tags = productTags(product);
    if (tags) {
      item.querySelector(".product-meta").after(tags);
    }
    const differenceLine = document.createElement("p");
    differenceLine.className = "shade-difference";
    differenceLine.textContent = describeDifference(pickedColor, hexToRgb(product.shadeHex));
    item.querySelector(".product-meta").after(differenceLine);
    (tags ?? differenceLine).after(shopLinksLine(product));
    const paletteFamily = paletteMatch(product, palette);
    if (paletteFamily) {
      const paletteLabel = document.createElement("p");
      paletteLabel.className = "palette-label";
      paletteLabel.textContent = `✨ In your palette (${paletteFamily})`;
      item.querySelector(".product-brand").before(paletteLabel);
    }
    if (product.fits) {
      item.classList.add("product-fits");
      const fitsLabel = document.createElement("p");
      fitsLabel.className = "fits-label";
      fitsLabel.textContent = "✓ Fits what matters to you";
      item.querySelector(".product-brand").before(fitsLabel);
    }
    resultsList.append(item);
  }
}

// The card under the photo: its title, a note when there are no close
// matches or the guess has a question, and the first few matches.
function renderTopMatchesCard(matches, question) {
  topMatchesTitle.textContent = topMatchesHeading(categorySelect.value, sortSelect.value);
  topMatchesNote.replaceChildren();
  topMatchesNote.hidden = true;
  if (matches.length === 0) {
    topMatchesNote.hidden = false;
    topMatchesNote.textContent = "No close matches for this spot. Tap a different spot on the makeup.";
  } else if (question === "lipstick-or-blush") {
    topMatchesNote.hidden = false;
    topMatchesNote.append(
      colorGuess.textContent,
      " ",
      feedbackButton("Lipstick", "secondary guess-type", () => confirmProductType("lipstick")),
      " ",
      feedbackButton("Blush", "secondary guess-type", () => confirmProductType("blush")),
    );
  } else if (question === "what-is-it") {
    topMatchesNote.hidden = false;
    topMatchesNote.append(
      "What is it? ",
      feedbackButton("Pick the type ↓", "secondary", () => colorGuess.scrollIntoView({ behavior: "smooth", block: "center" })),
    );
  }
  renderTopMatches(topMatchesList, matches, rgbToHex(pickedColor), showMatchCard);
}

// Scrolls to a match's full card in step 3 and briefly highlights it.
function showMatchCard(product) {
  const card = resultsList.querySelector(`[data-match-id="${CSS.escape(String(product.id))}"]`);
  if (!card) {
    return;
  }
  card.scrollIntoView({ behavior: "smooth", block: "center" });
  card.setAttribute("tabindex", "-1");
  card.focus({ preventScroll: true });
  card.classList.remove("highlight");
  // Reading offsetWidth restarts the highlight if the same row is tapped twice.
  void card.offsetWidth;
  card.classList.add("highlight");
  setTimeout(() => card.classList.remove("highlight"), 1600);
}

// The ⋯ menu in a card's corner: hide the product because it's discontinued,
// or because it's not for the user. Either way every shade of it is hidden.
function cardMenu(product) {
  const menu = document.createElement("details");
  menu.className = "card-menu";
  const toggle = document.createElement("summary");
  toggle.textContent = "⋯";
  toggle.setAttribute("aria-label", `More options for ${product.brand} ${product.productName}`);
  toggle.title = "More options";
  const choices = document.createElement("div");
  choices.className = "card-menu-choices";
  const choiceLabels = { discontinued: "🚫 Discontinued, don't show it", "not-for-me": "🙈 Don't show me this" };
  for (const [reason, label] of Object.entries(choiceLabels)) {
    const choice = document.createElement("button");
    choice.type = "button";
    choice.className = "secondary card-menu-choice";
    choice.dataset.reason = reason;
    choice.textContent = label;
    choice.addEventListener("click", () => hide(product, reason));
    choices.append(choice);
  }
  menu.append(toggle, choices);
  return menu;
}

function hide(product, reason) {
  hiddenProducts = hideProduct(hiddenProducts, product, reason);
  storeHiddenProducts(hiddenProducts);
  lastHidden = hiddenProducts[0];
  renderHiddenProducts();
  renderResults();
  // The card is gone, so keep the keyboard on Undo.
  hiddenStatus.querySelector("button")?.focus();
}

function showAgain(lineId) {
  hiddenProducts = showProductAgain(hiddenProducts, lineId);
  storeHiddenProducts(hiddenProducts);
  if (lastHidden?.lineId === lineId) {
    lastHidden = null;
  }
  renderHiddenProducts();
  renderResults();
}

// "Hidden NYX Soft Matte Lip Cream (discontinued). Undo" right after hiding,
// and the folded list of everything hidden, each with Show again.
function renderHiddenProducts() {
  hiddenStatus.replaceChildren();
  if (lastHidden) {
    const undo = document.createElement("button");
    undo.type = "button";
    undo.className = "secondary hidden-undo";
    undo.textContent = "Undo";
    undo.addEventListener("click", () => showAgain(lastHidden.lineId));
    hiddenStatus.append(
      `Hidden ${lastHidden.brand} ${lastHidden.productName} (${HIDE_REASONS[lastHidden.reason].toLowerCase()}). `,
      undo,
    );
  }
  hiddenProductsPanel.hidden = hiddenProducts.length === 0;
  hiddenSummary.textContent = `🚫 ${hiddenProducts.length} ${hiddenProducts.length === 1 ? "product" : "products"} hidden · Show list`;
  hiddenList.replaceChildren(
    ...hiddenProducts.map((hidden) => {
      const item = document.createElement("li");
      const showButton = document.createElement("button");
      showButton.type = "button";
      showButton.className = "secondary";
      showButton.textContent = "Show again";
      showButton.setAttribute("aria-label", `Show ${hidden.brand} ${hidden.productName} again`);
      showButton.addEventListener("click", () => showAgain(hidden.lineId));
      const name = document.createElement("span");
      name.textContent = `${hidden.brand} ${hidden.productName} · ${HIDE_REASONS[hidden.reason]}`;
      item.append(name, showButton);
      return item;
    }),
  );
}

// A ♡ button that saves the product to "My saved shades", or removes it once
// it's saved.
function saveButton(product) {
  const saved = isSaved(savedShades, product.id);
  const button = document.createElement("button");
  button.type = "button";
  button.className = saved ? "save-button saved" : "save-button";
  button.textContent = saved ? "♥ Saved" : "♡ Save";
  button.dataset.productId = product.id;
  button.setAttribute("aria-pressed", String(saved));
  button.setAttribute("aria-label", `${saved ? "Remove" : "Save"} ${product.name} by ${product.brand}`);
  button.addEventListener("click", () =>
    toggleSaved(product.id, {
      yourColor: rgbToHex(pickedColor),
      match: product.match,
      paidPrice: parsePaidPrice(paidPriceInput.value) ?? undefined,
    }),
  );
  return button;
}

// "Saved Lip Cream · Addis Ababa to Saved makeup. See Saved makeup", worded
// like the Skincare tab's, under the button that was tapped.
function saveStatus(product, saved) {
  const status = document.createElement("p");
  status.className = "save-status";
  status.setAttribute("role", "status");
  if (!saved) {
    status.textContent = `Removed ${product.name} from Saved makeup.`;
    return status;
  }
  const link = document.createElement("a");
  link.href = "saved.html";
  link.textContent = "See Saved makeup";
  status.append(`Saved ${product.name} to Saved makeup. `, link);
  return status;
}

function toggleSaved(productId, details) {
  const savePressed = document.activeElement?.classList.contains("save-button");
  savedShades = toggleSavedShade(savedShades, productId, details);
  storeSavedShades(savedShades);
  saveNote = { productId, saved: isSaved(savedShades, productId) };
  renderSavedCount();
  renderResults();
  // The matches are redrawn, so keep focus on the button that was pressed.
  if (savePressed) {
    resultsList.querySelector(`[data-product-id="${productId}"]`)?.focus();
  }
}

// "⛔ Following your avoid list: 1 added · 1 flag off. Edit your list"
function renderAvoidNote() {
  avoidNoteSummary.textContent = describeAvoidList(avoidList);
}

// The saved shades live on their own page; the side menu shows how many.
function renderSavedCount() {
  showSavedCount(savedShades.length);
}

photoInput.addEventListener("change", () => handlePhoto(photoInput.files[0]));
seeAllMatchesButton.addEventListener("click", () => resultsHeading.scrollIntoView({ behavior: "smooth", block: "start" }));

canvas.addEventListener("click", (event) => {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor(((event.clientX - rect.left) / rect.width) * canvas.width);
  const y = Math.floor(((event.clientY - rect.top) / rect.height) * canvas.height);
  if (choosingWhite) {
    useWhiteSpot(x, y);
  } else {
    pickShade(x, y);
  }
});

// Forgets the lighting fix, as for a new photo.
function resetLighting() {
  whiteSpot = null;
  choosingWhite = false;
  whiteMarker.hidden = true;
  undoLightingButton.hidden = true;
  fixLightingButton.setAttribute("aria-pressed", "false");
  fixLightingButton.textContent = "⚪ Fix the lighting: tap something white";
  lightingStatus.textContent = LIGHTING_HINT;
  pickedCorrected.hidden = true;
}

// Reads the tapped spot as the photo's white. If it can't be white (too dark
// or too colorful), says why and waits for another tap; otherwise corrects
// the color already picked.
function useWhiteSpot(x, y) {
  const spot = averageColor(context.getImageData(0, 0, canvas.width, canvas.height), x, y, SAMPLE_RADIUS);
  const problem = whiteSpotProblem(spot);
  if (problem) {
    lightingStatus.textContent = problem;
    return;
  }
  whiteSpot = spot;
  choosingWhite = false;
  whiteMarker.style.left = `${(x / canvas.width) * 100}%`;
  whiteMarker.style.top = `${(y / canvas.height) * 100}%`;
  whiteMarker.hidden = false;
  fixLightingButton.setAttribute("aria-pressed", "false");
  fixLightingButton.textContent = "⚪ Pick a different white spot";
  undoLightingButton.hidden = false;
  const tint = lightTint(spot);
  lightingStatus.textContent =
    tint === "neutral"
      ? "✓ Checked against the white spot (the ring). The light was close to neutral, so colors barely change."
      : `✓ Corrected for ${tint} light using the white spot (the ring). Colors now read as they would on plain white paper.`;
  if (pickedSpot) {
    pickShade(pickedSpot.x, pickedSpot.y);
  }
}

fixLightingButton.addEventListener("click", () => {
  choosingWhite = true;
  fixLightingButton.setAttribute("aria-pressed", "true");
  lightingStatus.textContent = "Now tap something white in the photo, like a sheet of paper or a napkin.";
});

undoLightingButton.addEventListener("click", () => {
  resetLighting();
  if (pickedSpot) {
    pickShade(pickedSpot.x, pickedSpot.y);
  }
});

categorySelect.addEventListener("change", () => {
  categoryFromGuess = false;
  renderResults();
});
sortSelect.addEventListener("change", () => {
  saveSortChoice(sortSelect.value);
  renderResults();
});
paidPriceInput.addEventListener("input", renderResults);
maxPriceInput.addEventListener("input", () => {
  savePreferences(currentPreferences());
  renderResults();
});
paletteFirstCheckbox.addEventListener("change", () => {
  savePreferences(currentPreferences());
  renderResults();
});

brandInput.addEventListener("input", () => {
  renderBrandCheck();
  renderResults();
});

keyForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const apiKey = keyInput.value.trim();
  if (!apiKey) {
    keyStatus.textContent = "Paste your key into the box first.";
    return;
  }
  saveApiKey(apiKey);
  keyInput.value = "";
  showKeyStatus();
  renderResults();
});

keyRemoveButton.addEventListener("click", () => {
  saveApiKey("");
  keyInput.value = "";
  showKeyStatus();
  renderResults();
});

// Everything needed to bring the current product back later, except the photo.
function describeCurrentProduct() {
  return {
    originalWidth: originalPhotoSize.width,
    originalHeight: originalPhotoSize.height,
    tapX: pickedSpot.x,
    tapY: pickedSpot.y,
    color: rgbToHex(pickedColor),
    brand: brandInput.value,
    paidPrice: paidPriceInput.value,
    category: categorySelect.value,
  };
}

// Recent products keep a compressed photo, so several fit in storage.
function currentProductForRecents() {
  return { ...describeCurrentProduct(), photo: canvas.toDataURL("image/jpeg", 0.9) };
}

// Keeps the current photo and choices for this tab when leaving the page, such
// as to open My saved shades, so they're back on return. A PNG keeps colors
// exact; if it's too big to store, a JPEG is tried instead.
function rememberCurrentSearch() {
  if (pickedSpot === null) {
    return;
  }
  const search = describeCurrentProduct();
  if (!rememberSearch({ ...search, photo: canvas.toDataURL("image/png") })) {
    if (!rememberSearch({ ...search, photo: canvas.toDataURL("image/jpeg", 0.92) })) {
      forgetSearch();
    }
  }
}

// Puts back a product's photo and choices. The AI isn't asked again, since
// each identification costs money. Returns false if the photo won't open.
async function restoreProduct(search) {
  let image;
  try {
    image = await loadImage(search.photo);
  } catch {
    return false;
  }
  canvas.width = image.width;
  canvas.height = image.height;
  context.drawImage(image, 0, 0);
  photoArea.hidden = false;
  originalPhotoSize = { width: search.originalWidth, height: search.originalHeight };
  guessAnswer = null;
  categoryFromGuess = false;
  brandInput.value = search.brand;
  paidPriceInput.value = search.paidPrice;
  if ([...categorySelect.options].some((option) => option.value === search.category)) {
    categorySelect.value = search.category;
  }
  identificationResult.replaceChildren();
  renderBrandCheck();
  pickShade(Math.min(search.tapX, canvas.width - 1), Math.min(search.tapY, canvas.height - 1));
  if (currentApiKey()) {
    identificationStatus.hidden = false;
    identificationStatus.textContent = "Your photo is back. To identify it with AI again, choose the photo again.";
  } else {
    identificationStatus.hidden = true;
  }
  return true;
}

async function restoreRememberedSearch() {
  const search = recallSearch();
  if (search && !(await restoreProduct(search))) {
    forgetSearch();
  }
}

// A scanned barcode named the product: its brand goes in the brand box, so
// matches are other brands. When its shade's color is known, the matches
// show for that color right away, as if the user had tapped it in a photo.
function useScannedProduct(product, shade) {
  brandInput.value = (shade?.brand ?? product.brand.split(",")[0]).trim();
  renderBrandCheck();
  if (!shade) {
    renderResults();
    return;
  }
  latestIdentification += 1;
  pickedSpot = null;
  originalPhotoSize = null;
  photoArea.hidden = true;
  photoWarning.hidden = true;
  pickedColor = hexToRgb(shade.shadeHex);
  categorySelect.value = shade.category;
  categoryFromGuess = true;
  guessAnswer = "confirmed";
  renderResults();
  resultsHeading.scrollIntoView({ behavior: "smooth", block: "start" });
}

// Clears the current product (photo, tapped color, brand, price, and matches).
// Saved shades, recent products, and "What matters to you?" choices stay.
function clearCurrentProduct() {
  clearScan();
  // Drop any AI answer still on its way for the old photo.
  latestIdentification += 1;
  pickedColor = null;
  pickedSpot = null;
  originalPhotoSize = null;
  resetGuessAnswer();
  resetLighting();
  photoInput.value = "";
  brandInput.value = "";
  paidPriceInput.value = "";
  photoArea.hidden = true;
  sampleMarker.hidden = true;
  photoWarning.hidden = true;
  uploadError.hidden = true;
  identificationResult.replaceChildren();
  identificationStatus.classList.remove("error");
  identificationStatus.textContent = NO_PHOTO_STATUS_TEXT;
  identificationStatus.hidden = false;
  forgetSearch();
  renderBrandCheck();
  renderResults();
  uploadHeading.scrollIntoView({ behavior: "smooth", block: "start" });
}

function startOver() {
  const confirmed = window.confirm(
    "Clear this photo and start over with a new product? Your saved makeup and choices will stay.",
  );
  if (confirmed) {
    clearCurrentProduct();
  }
}

// Moves the current product into "Your recent products" and clears the page
// for the next one.
function addAnotherProduct() {
  recentProducts = storeRecentProducts(addRecentProduct(recentProducts, currentProductForRecents()));
  renderRecentProducts();
  clearCurrentProduct();
}

// Brings back a recent product. The product on screen, if any, takes its
// place in the recent row so nothing is lost.
async function openRecentProduct(index) {
  const chosen = recentProducts[index];
  if (!chosen) {
    return;
  }
  let remaining = recentProducts.filter((_, position) => position !== index);
  if (pickedSpot !== null) {
    remaining = addRecentProduct(remaining, currentProductForRecents());
  }
  recentProducts = storeRecentProducts(remaining);
  renderRecentProducts();
  await restoreProduct(chosen);
  uploadHeading.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderRecentProducts() {
  recentProductsSection.hidden = recentProducts.length === 0;
  recentList.replaceChildren(
    ...recentProducts.map((product, index) => {
      const label = [colorName(hexToRgb(product.color)), product.brand.trim()].filter(Boolean).join(" · ");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "recent-product";
      button.setAttribute("aria-label", `Open recent product: ${label}`);
      const swatch = document.createElement("span");
      swatch.className = "recent-swatch";
      swatch.style.background = product.color;
      const text = document.createElement("span");
      text.textContent = label;
      button.append(swatch, text);
      button.addEventListener("click", () => openRecentProduct(index));
      return button;
    }),
  );
}

startOverButton.addEventListener("click", startOver);
addAnotherButton.addEventListener("click", addAnotherProduct);
window.addEventListener("pagehide", rememberCurrentSearch);

showPreferences(loadPreferences());
sortSelect.value = loadSortChoice();
renderSavedCount();
renderAvoidNote();
renderHiddenProducts();
// Read fresh each scan, so a list changed in another tab is followed.
const clearScan = setUpMakeupBarcode({ getAvoidList: () => makeupPart(loadAvoidList()), products, onScanned: useScannedProduct });
showKeyStatus();
renderRecentProducts();
restoreRememberedSearch();
