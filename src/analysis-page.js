// The Analysis page: draws the three cards from what's saved on this device.
import { shadeAnalysis, skincareAnalysis } from "./analysis.js";
import { loadAvoidList } from "./avoid-list.js";
import {
  addToMyProducts,
  isInMyProducts,
  loadMyProducts,
  MAX_MY_PRODUCTS,
  removeFromMyProducts,
  saveMyProducts,
} from "./my-products.js";
import { realProductCard } from "./real-product-card.js";
import {
  CONCERNS,
  findSkincareForYou,
  loadSkincareProfile,
  productCheckFor,
  recommendIngredients,
  saveSkincareProfile,
  SKIN_TYPES,
} from "./skincare-finder.js";
import { averageColor, colorName, hexToRgb, rgbToHex, typicalHex } from "./color.js";
import { photoProblem } from "./photo-quality.js";
import { findFoundations, loadSkin, looksLikeSkin, nearestSkinTone, saveSkin, SKIN_TONES, UNDERTONES } from "./foundation-finder.js";
import { isHidden, loadHiddenProducts } from "./hidden-products.js";
import {
  COLOR_FAMILIES,
  colorsThatSuit,
  LOOKS,
  loadPalette,
  paletteColors,
  paletteMatch,
  palettePicks,
  savePalette,
  skinDepth,
  suitsSources,
} from "./palette.js";
import { priceText, sourceLink } from "./product-details.js";
import { products } from "./products.js";
import { isSaved, loadSavedShades, storeSavedShades, toggleSavedShade } from "./saved-shades.js";
import { showSavedCount } from "./side-menu.js";
import { splitSwatch } from "./swatch.js";

const $ = (id) => document.getElementById(id);

function dollars(amount) {
  return Number.isInteger(amount) ? `$${amount}` : `$${amount.toFixed(2)}`;
}

function plural(count, word) {
  return `${count} ${count === 1 ? word : `${word}s`}`;
}

// A list of "Fragrance · 3" lines, each with a bar as long as its share of
// the biggest count, or a single line saying there's nothing to show.
function fillBars(list, rows, total, emptyText) {
  if (rows.length === 0) {
    const item = document.createElement("li");
    item.className = "analysis-none";
    item.textContent = emptyText;
    list.replaceChildren(item);
    return;
  }
  list.replaceChildren(
    ...rows.map(({ name, count }) => {
      const item = document.createElement("li");
      const label = document.createElement("span");
      label.textContent = `${name} · ${count} of ${total}`;
      const bar = document.createElement("span");
      bar.className = "analysis-bar";
      bar.style.width = `${Math.max(8, Math.round((count / total) * 100))}%`;
      bar.setAttribute("aria-hidden", "true");
      item.append(label, bar);
      return item;
    }),
  );
}

function renderSkincare() {
  const result = skincareAnalysis(loadMyProducts(), loadAvoidList());
  $("skincare-analysis-empty").hidden = result.productCount > 0;
  $("skincare-analysis").hidden = result.productCount === 0;
  if (result.productCount === 0) {
    return;
  }
  const verb = (count) => (count === 1 ? "has" : "have");
  const parts = [
    result.productCount === 1
      ? `Your product ${result.flaggedCount === 1 ? "has" : "has no"} ingredients to watch`
      : `${result.flaggedCount} of your ${result.productCount} products ${verb(result.flaggedCount)} ingredients to watch`,
  ];
  if (result.avoidedCount > 0) {
    parts.push(result.productCount === 1 ? "it has something on your avoid list" : `${result.avoidedCount} ${verb(result.avoidedCount)} something on your avoid list`);
  }
  $("skincare-analysis-summary").textContent = `${parts.join(", and ")}.`;
  fillBars($("skincare-flag-kinds"), result.flagKinds, result.productCount, "✓ None of your products have ingredients to watch.");
  fillBars($("skincare-common"), result.commonIngredients, result.productCount, "No ingredient is in more than one of your products yet.");
}

function renderShades() {
  const result = shadeAnalysis(loadSavedShades(), products);
  $("shade-analysis-empty").hidden = result.shadeCount > 0;
  $("shade-analysis").hidden = result.shadeCount === 0;
  if (result.shadeCount === 0) {
    return;
  }
  const types = result.types.map(({ name, count }) => plural(count, name)).join(", ");
  const average = result.averagePrice === null ? "" : `, about ${dollars(result.averagePrice)} on average`;
  $("shade-analysis-summary").textContent = `${plural(result.shadeCount, "saved shade")}: ${types}${average}.`;
  const palette = $("shade-palette");
  palette.setAttribute("aria-label", `Your saved colors, mostly ${result.colorFamilies[0].name}`);
  palette.replaceChildren(
    ...result.swatches.map((hex) => {
      const swatch = document.createElement("span");
      swatch.className = "palette-swatch";
      swatch.style.background = hex;
      return swatch;
    }),
  );
  fillBars($("shade-families"), result.colorFamilies, result.shadeCount, "");
  fillBars($("shade-brands"), result.brands, result.shadeCount, "");
}

let skin = loadSkin();

function updateSkin(changed) {
  skin = changed;
  saveSkin(skin);
  renderFoundationFinder();
  renderPalette();
}

const skinCanvas = $("skin-canvas");
const skinContext = skinCanvas.getContext("2d", { willReadFrequently: true });
let skinPhotoSize = null;
const MAX_SKIN_PHOTO_WIDTH = 600;

// A color read that doesn't look like skin, kept until the user taps
// "Use it anyway" or reads another spot.
let notSkinColor = null;

// Reads the skin tone around a spot on the photo: a wide area for the first
// read from the middle, a small one for a tap, so a tap reads just that patch.
// Warns, like the Makeup tab, when the light makes the color hard to read. A
// color that can't be skin (a shirt, a wall, very dark hair) doesn't replace
// the tone; a note says so, with "Use it anyway" in case it really is skin.
function readSkinAt(x, y, radius) {
  const imageData = skinContext.getImageData(0, 0, skinCanvas.width, skinCanvas.height);
  const rgb = averageColor(imageData, x, y, radius);
  const marker = $("skin-marker");
  marker.style.left = `${(x / skinCanvas.width) * 100}%`;
  marker.style.top = `${(y / skinCanvas.height) * 100}%`;
  marker.hidden = false;
  const problem = photoProblem(imageData, skinPhotoSize.width, skinPhotoSize.height, { x, y });
  $("skin-photo-warning").hidden = problem === null;
  $("skin-photo-warning").textContent = problem ?? "";
  if (!looksLikeSkin(rgb)) {
    notSkinColor = rgbToHex(rgb);
    $("skin-not-skin").hidden = false;
    $("skin-not-skin-text").textContent = skin.toneHex
      ? "That spot doesn't look like skin, so your tone didn't change. Tap a clear patch of your cheek, jaw, or wrist. "
      : "That spot doesn't look like skin. Tap a clear patch of your cheek, jaw, or wrist, or pick the closest tone above. ";
    return;
  }
  notSkinColor = null;
  $("skin-not-skin").hidden = true;
  updateSkin({ ...skin, toneHex: rgbToHex(rgb), fromPhoto: true });
}

$("skin-use-anyway").addEventListener("click", () => {
  if (notSkinColor) {
    $("skin-not-skin").hidden = true;
    updateSkin({ ...skin, toneHex: notSkinColor, fromPhoto: true });
    notSkinColor = null;
  }
});

// Shows the photo the user picked, reads it from the middle to start, and
// lets them tap their skin to read a better spot.
async function readSkinPhoto(file) {
  if (!file?.type.startsWith("image/")) {
    $("skin-status").textContent = "That file isn't a photo. Choose a JPG, PNG, or HEIC picture.";
    return;
  }
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    $("skin-status").textContent = "Couldn't open that photo. Try another one, or tap the closest skin tone above.";
    return;
  }
  const scale = Math.min(1, MAX_SKIN_PHOTO_WIDTH / bitmap.width);
  skinCanvas.width = Math.round(bitmap.width * scale);
  skinCanvas.height = Math.round(bitmap.height * scale);
  skinContext.drawImage(bitmap, 0, 0, skinCanvas.width, skinCanvas.height);
  skinPhotoSize = { width: bitmap.width, height: bitmap.height };
  $("skin-photo-area").hidden = false;
  const shortSide = Math.min(skinCanvas.width, skinCanvas.height);
  readSkinAt(Math.floor(skinCanvas.width / 2), Math.floor(skinCanvas.height / 2), Math.floor(shortSide / 5));
}

skinCanvas.addEventListener("click", (event) => {
  const rect = skinCanvas.getBoundingClientRect();
  const x = Math.floor(((event.clientX - rect.left) / rect.width) * skinCanvas.width);
  const y = Math.floor(((event.clientY - rect.top) / rect.height) * skinCanvas.height);
  readSkinAt(x, y, Math.max(4, Math.floor(Math.min(skinCanvas.width, skinCanvas.height) / 25)));
});

// One foundation result: your skin next to the shade, its undertone when the
// name says it, brand, name, price, match, and Save.
function foundationCard(product) {
  const item = document.createElement("li");
  item.className = "product-card";
  item.append(
    splitSwatch(skin.toneHex, product.shadeHex, `Your skin next to ${product.name}`, { className: "product-image", withLabels: true }),
  );
  const info = document.createElement("div");
  info.className = "product-info";
  if (product.undertone) {
    const label = document.createElement("p");
    label.className = product.undertoneMatch ? "palette-label" : "hint undertone-note";
    label.textContent = product.undertoneMatch ? `✨ Matches your ${product.undertone} undertone` : `Labeled ${product.undertone}`;
    info.append(label);
  }
  const brand = document.createElement("p");
  brand.className = "product-brand";
  brand.textContent = product.brand;
  const name = document.createElement("p");
  name.className = "product-name";
  name.textContent = product.name;
  const meta = document.createElement("p");
  meta.className = "product-meta";
  meta.textContent = `${priceText(product)} · ${product.match}% match`;
  const saved = isSaved(loadSavedShades(), product.id);
  const save = document.createElement("button");
  save.type = "button";
  save.className = saved ? "save-button saved" : "save-button";
  save.textContent = saved ? "♥ Saved" : "♡ Save";
  save.setAttribute("aria-pressed", String(saved));
  save.setAttribute("aria-label", `${saved ? "Remove" : "Save"} ${product.name} by ${product.brand}`);
  save.addEventListener("click", () => {
    const shades = toggleSavedShade(loadSavedShades(), product.id, { yourColor: skin.toneHex, match: product.match });
    storeSavedShades(shades);
    showSavedCount(shades.length);
    renderFoundationFinder();
  });
  info.append(brand, name, meta, save);
  item.append(info);
  return item;
}

function renderFoundationFinder() {
  $("skin-tone-choices").replaceChildren(
    ...SKIN_TONES.map((tone) =>
      chip(tone.name, !skin.fromPhoto && skin.toneHex === tone.hex, () => {
        $("skin-photo-area").hidden = true;
        notSkinColor = null;
        updateSkin({ ...skin, toneHex: tone.hex, fromPhoto: false });
      }, tone.hex),
    ),
  );
  $("undertone-choices").replaceChildren(
    ...[...UNDERTONES, null].map((undertone) =>
      chip(undertone === null ? "Not sure" : undertone[0].toUpperCase() + undertone.slice(1), skin.undertone === undertone, () =>
        updateSkin({ ...skin, undertone }),
      ),
    ),
  );
  const status = $("skin-status");
  status.replaceChildren();
  if (skin.toneHex && skin.fromPhoto) {
    const dot = document.createElement("span");
    dot.className = "chip-swatch";
    dot.style.background = skin.toneHex;
    dot.setAttribute("aria-hidden", "true");
    status.append(dot, ` From your photo: closest to ${nearestSkinTone(hexToRgb(skin.toneHex)).name.toLowerCase()}. Not right? Tap another patch of skin, or the closest tone above.`);
  }
  if (!skin.toneHex) {
    $("foundation-summary").textContent = "Pick your skin tone or use a photo to see foundations that match.";
    $("foundation-results").replaceChildren();
    return;
  }
  const hidden = loadHiddenProducts();
  const results = findFoundations(hexToRgb(skin.toneHex), skin.undertone, products, {
    isHidden: (product) => isHidden(hidden, product.lineId),
  });
  const matching = results.filter((product) => product.undertoneMatch).length;
  $("foundation-summary").textContent =
    results.length === 0
      ? `No close foundations for this ${colorName(hexToRgb(skin.toneHex))} tone in the data yet. Try the next tone over.`
      : skin.undertone === null
        ? `${results.length} real foundations closest to your skin tone. Pick your undertone to put the best fits first.`
        : `${results.length} real foundations closest to your skin tone; ${matching} say they're for a ${skin.undertone} undertone. Only some shade names say.`;
  $("foundation-results").replaceChildren(...results.map(foundationCard));
}

$("skin-photo-input").addEventListener("change", (event) => {
  readSkinPhoto(event.target.files[0]);
  event.target.value = "";
});

let skincareProfile = loadSkincareProfile();

// Counts searches, so an answer to an older choice that arrives late is ignored.
let skincareSearch = 0;

function updateSkincareProfile(changed) {
  skincareProfile = changed;
  saveSkincareProfile(skincareProfile);
  skincareSearch += 1;
  $("skincare-products").replaceChildren();
  $("skincare-products-status").textContent = "";
  renderSkincareMatch();
}

const skinTypeLabel = (id) => SKIN_TYPES.find((type) => type.id === id).label.toLowerCase();

// One recommended ingredient: what it helps with, why, and how it suits the
// user's skin type.
function ingredientPick(ingredient) {
  const item = document.createElement("li");
  item.className = "ingredient-pick";
  const name = document.createElement("span");
  name.className = "ingredient-pick-name";
  name.textContent = ingredient.name;
  const forConcerns = document.createElement("span");
  forConcerns.className = "hint";
  forConcerns.textContent = `For ${ingredient.forConcerns.join(", ").toLowerCase()}`;
  const why = document.createElement("span");
  why.append(`${ingredient.why} `, ...withSpaces(ingredient.sources.map(sourceLink)));
  item.append(name, forConcerns, why);
  if (ingredient.fit === "suits") {
    const fit = document.createElement("span");
    fit.className = "ingredient-pick-fit";
    fit.textContent = `✨ A good fit for ${skinTypeLabel(skincareProfile.skinType)} skin`;
    item.append(fit);
  } else if (ingredient.fit === "caution") {
    const caution = document.createElement("span");
    caution.className = "ingredient-pick-caution";
    caution.append(`⚠️ For ${skinTypeLabel(skincareProfile.skinType)} skin: ${ingredient.note} `, sourceLink(ingredient.noteSource));
    item.append(caution);
  }
  return item;
}

// Links with a space between each, to append after a sentence.
function withSpaces(links) {
  return links.flatMap((link, index) => (index === 0 ? [link] : [" ", link]));
}

// Save to My products, the same as on the Skincare tab.
function mySaveButton(product) {
  const saved = isInMyProducts(loadMyProducts(), product);
  const button = document.createElement("button");
  button.type = "button";
  button.className = saved ? "save-button saved" : "save-button";
  button.textContent = saved ? "♥ Saved" : "♡ Save";
  button.setAttribute("aria-label", `${saved ? "Remove" : "Save"} ${product.name} ${saved ? "from" : "to"} Saved skincare`);
  button.setAttribute("aria-pressed", String(saved));
  button.addEventListener("click", () => {
    const status = $("skincare-products-status");
    const myProducts = loadMyProducts();
    if (isInMyProducts(myProducts, product)) {
      saveMyProducts(removeFromMyProducts(myProducts, product));
      status.textContent = `Removed ${product.name} from Saved skincare.`;
    } else {
      const added = addToMyProducts(myProducts, product);
      if (added === null) {
        status.textContent = `Saved skincare is full (${MAX_MY_PRODUCTS}). Remove one on the Saved skincare page to save another.`;
        return;
      }
      saveMyProducts(added);
      const link = document.createElement("a");
      link.href = "my-products.html";
      link.textContent = "See Saved skincare";
      status.replaceChildren(`Saved ${product.name} to Saved skincare. `, link);
    }
    button.replaceWith(mySaveButton(product));
  });
  return button;
}

// A real product's card, with which recommended ingredients it has and
// whether it passes the skin type's check.
function skincareMatchCard(product) {
  const actions = document.createElement("div");
  actions.className = "online-card-actions";
  if (product.skinTypeFit) {
    const fit = document.createElement("p");
    fit.className = "ingredient-pick-fit";
    fit.textContent = `✨ ${product.skinTypeFit}`;
    actions.append(fit);
  }
  const helps = document.createElement("p");
  helps.className = "hint";
  helps.textContent = `Has ${product.helps.join(", ").toLowerCase()}`;
  actions.append(helps, mySaveButton(product));
  return realProductCard(product, loadAvoidList(), actions);
}

async function showSkincareProducts() {
  const search = ++skincareSearch;
  const button = $("skincare-products-button");
  const status = $("skincare-products-status");
  button.disabled = true;
  status.textContent = "Looking for real products with these ingredients…";
  $("skincare-products").replaceChildren();
  try {
    const { products: found } = await findSkincareForYou(skincareProfile.skinType, skincareProfile.concerns);
    if (search !== skincareSearch) {
      return;
    }
    const fitting = found.filter((product) => product.skinTypeFit).length;
    const check = productCheckFor(skincareProfile.skinType);
    if (found.length === 0) {
      status.textContent = "No real products with these ingredients turned up. Try another concern.";
    } else if (check && fitting > 0) {
      status.replaceChildren(
        `${found.length} real products from Open Beauty Facts. The ${fitting} marked ✨ ${check.label.toLowerCase()} come first, as dermatologists suggest for ${skinTypeLabel(skincareProfile.skinType)} skin. `,
        sourceLink(check.source),
        " Prices aren't listed there.",
      );
    } else {
      status.textContent = `${found.length} real products from Open Beauty Facts. Prices aren't listed there.`;
    }
    $("skincare-products").replaceChildren(...found.map(skincareMatchCard));
  } catch {
    if (search === skincareSearch) {
      status.textContent = "Couldn't reach the product database. Check your internet connection and try again.";
    }
  } finally {
    if (search === skincareSearch) {
      button.disabled = false;
    }
  }
}

$("skincare-products-button").addEventListener("click", showSkincareProducts);

function renderSkincareMatch() {
  const { skinType, concerns } = skincareProfile;
  $("skin-type-choices").replaceChildren(
    ...SKIN_TYPES.map((type) =>
      chip(type.label, skinType === type.id, () =>
        updateSkincareProfile({ ...skincareProfile, skinType: skinType === type.id ? null : type.id }),
      ),
    ),
  );
  $("concern-choices").replaceChildren(
    ...CONCERNS.map((concern) =>
      chip(concern.label, concerns.includes(concern.id), () =>
        updateSkincareProfile({ ...skincareProfile, concerns: toggle(concerns, concern.id) }),
      ),
    ),
  );
  const ingredients = recommendIngredients(skinType, concerns);
  $("skincare-ingredients").replaceChildren(...ingredients.map(ingredientPick));
  $("skincare-products-button").hidden = ingredients.length === 0;
  $("skincare-match-summary").textContent =
    concerns.length === 0
      ? "Pick what you'd like to work on to see the ingredients that help."
      : skinType === null
        ? `${ingredients.length} key ingredients for that. Pick your skin type to put the best ones for you first.`
        : `${ingredients.length} key ingredients for ${skinTypeLabel(skinType)} skin, best fits first.`;
}

let palette = loadPalette();

// A tap-to-pick button that shows whether it's picked.
function chip(label, picked, onToggle, swatchHex = null) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = picked ? "chip picked" : "chip";
  button.setAttribute("aria-pressed", String(picked));
  if (swatchHex) {
    const dot = document.createElement("span");
    dot.className = "chip-swatch";
    dot.style.background = swatchHex;
    dot.setAttribute("aria-hidden", "true");
    button.append(dot);
  }
  button.append(label);
  button.addEventListener("click", onToggle);
  return button;
}

function toggle(list, item) {
  return list.includes(item) ? list.filter((other) => other !== item) : [...list, item];
}

function updatePalette(changed) {
  palette = changed;
  savePalette(palette);
  renderPalette();
}

function pickCard(product) {
  const item = document.createElement("li");
  const swatch = document.createElement("span");
  swatch.className = "palette-swatch small";
  swatch.style.background = product.shadeHex;
  swatch.setAttribute("aria-hidden", "true");
  const text = document.createElement("span");
  text.textContent = `${product.brand} ${product.name} · ${priceText(product)}`;
  item.append(swatch, text);
  return item;
}

function renderPalette() {
  $("look-choices").replaceChildren(
    ...LOOKS.map((look) =>
      chip(look.label, palette.looks.includes(look.id), () => updatePalette({ ...palette, looks: toggle(palette.looks, look.id) })),
    ),
  );
  $("color-choices").replaceChildren(
    ...COLOR_FAMILIES.map((color) =>
      chip(color, palette.colors.includes(color), () => updatePalette({ ...palette, colors: toggle(palette.colors, color) }), typicalHex(color)),
    ),
  );
  // Colors for the skin tone and undertone set in the foundation finder; tap
  // one to add it to (or take it out of) the palette's colors.
  const suited = colorsThatSuit(skin);
  const colorSources = suitsSources(skin);
  if (skin.toneHex === null && skin.undertone === null) {
    $("suit-hint").textContent = "Set your skin tone and undertone in Your foundation match above to see colors that tend to suit you.";
  } else {
    const yourSkin = [skin.undertone && `${skin.undertone} undertone`, skin.toneHex && `${skinDepth(skin.toneHex)} skin`]
      .filter(Boolean)
      .join(" and ");
    $("suit-hint").replaceChildren(
      `${suited.length === 0 ? "No colors stand out yet" : "Best first"}, from your ${yourSkin}, as beauty guides suggest. Tap one to add it to your colors. A guide, not a rule. `,
      ...withSpaces(colorSources.map(sourceLink)),
    );
  }
  $("suit-choices").replaceChildren(
    ...suited.map((color) =>
      chip(color, palette.colors.includes(color), () => updatePalette({ ...palette, colors: toggle(palette.colors, color) }), typicalHex(color)),
    ),
  );

  const colors = paletteColors(palette);
  $("palette-summary").textContent =
    colors.length === 0 ? "Nothing picked yet." : `Your palette: ${colors.join(", ")}.`;

  const saved = loadSavedShades()
    .map((shade) => products.find((product) => product.id === shade.id))
    .filter((product) => product && ["lipstick", "blush"].includes(product.category));
  const fitting = saved.filter((product) => paletteMatch(product, palette)).length;
  $("palette-saved-fit").textContent =
    colors.length === 0 || saved.length === 0
      ? ""
      : `${fitting} of your ${saved.length} saved lipsticks and blushes ${fitting === 1 ? "is" : "are"} in your palette.`;

  const hidden = loadHiddenProducts();
  const picks = palettePicks(palette, products, { isHidden: (product) => isHidden(hidden, product.lineId), skin });
  $("palette-picks").replaceChildren(
    ...picks.map(({ color, products: picked, suits, closestToSkin }) => {
      const group = document.createElement("div");
      const heading = document.createElement("h3");
      heading.textContent = `Real ${color} picks, ${closestToSkin ? "closest to your skin" : "cheapest"} first`;
      group.append(heading);
      if (suits) {
        const label = document.createElement("p");
        label.className = "palette-label";
        label.append(`✨ ${suits} `, ...withSpaces(colorSources.map(sourceLink)));
        group.append(label);
      }
      const list = document.createElement("ul");
      list.className = "palette-pick-list";
      list.append(...picked.map(pickCard));
      group.append(list);
      return group;
    }),
  );
}

renderFoundationFinder();
renderSkincareMatch();
renderPalette();
renderSkincare();
renderShades();
