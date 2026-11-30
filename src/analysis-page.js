// The Analysis page: draws the three cards from what's saved on this device.
import { skincareAnalysis, savingsAnalysis, shadeAnalysis } from "./analysis.js";
import { loadAvoidList } from "./avoid-list.js";
import { loadMyProducts } from "./my-products.js";
import { typicalHex } from "./color.js";
import { isHidden, loadHiddenProducts } from "./hidden-products.js";
import { COLOR_FAMILIES, LOOKS, loadPalette, paletteColors, paletteMatch, palettePicks, savePalette } from "./palette.js";
import { priceText } from "./product-details.js";
import { products } from "./products.js";
import { loadSavedShades } from "./saved-shades.js";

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

function renderSavings() {
  const result = savingsAnalysis(loadSavedShades(), products);
  const text = $("savings-analysis");
  if (result.comparedCount === 0) {
    text.textContent =
      "Nothing to compare yet. On the Makeup tab, type what you paid in \"What did you pay for it?\", then tap ♡ Save on a cheaper match.";
  } else if (result.cheaperCount === 0) {
    text.textContent = `None of the ${plural(result.comparedCount, "shade")} you saved with a price cost less than what you paid.`;
  } else {
    text.textContent =
      `Switching to your ${plural(result.cheaperCount, "cheaper saved shade")} would save about ${dollars(result.totalSaved)} in all. ` +
      `The biggest: ${result.biggest.name}, ${dollars(result.biggest.difference)} less.`;
  }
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
  const picks = palettePicks(palette, products, { isHidden: (product) => isHidden(hidden, product.lineId) });
  $("palette-picks").replaceChildren(
    ...picks.map(({ color, products: picked }) => {
      const group = document.createElement("div");
      const heading = document.createElement("h3");
      heading.textContent = `Real ${color} picks, cheapest first`;
      const list = document.createElement("ul");
      list.className = "palette-pick-list";
      list.append(...picked.map(pickCard));
      group.append(heading, list);
      return group;
    }),
  );
}

renderPalette();
renderSkincare();
renderShades();
renderSavings();
