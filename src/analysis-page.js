// The Analysis page: draws the three cards from what's saved on this device.
import { orderSavings, SAVINGS_ORDERS, skincareAnalysis, savingsAnalysis, shadeAnalysis } from "./analysis.js";
import { loadAvoidList } from "./avoid-list.js";
import { loadMyProducts } from "./my-products.js";
import { typicalHex } from "./color.js";
import { isHidden, loadHiddenProducts } from "./hidden-products.js";
import { COLOR_FAMILIES, LOOKS, loadPalette, paletteColors, paletteMatch, palettePicks, savePalette } from "./palette.js";
import { priceText } from "./product-details.js";
import { products } from "./products.js";
import { loadSavedShades, setIgnoreSavings, setPaidPrice, storeSavedShades } from "./saved-shades.js";
import { parsePaidPrice } from "./savings.js";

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

// One labeled number in a savings row, like "You paid / $30".
function figure(label, value, className = "") {
  const cell = document.createElement("div");
  cell.className = `savings-figure ${className}`.trim();
  const labelText = document.createElement("span");
  labelText.className = "savings-figure-label";
  labelText.textContent = label;
  const valueText = document.createElement("span");
  valueText.className = "savings-figure-value";
  valueText.textContent = value;
  cell.append(labelText, valueText);
  return cell;
}

function savingsRow(row) {
  const item = document.createElement("li");
  item.className = "savings-row";
  const title = document.createElement("p");
  title.className = "savings-row-title";
  const swatch = document.createElement("span");
  swatch.className = "palette-swatch small";
  swatch.style.background = row.shadeHex;
  swatch.setAttribute("aria-hidden", "true");
  const name = document.createElement("span");
  name.textContent = `${row.brand} ${row.name}`;
  title.append(swatch, name);
  const saves = row.difference > 0;
  const figures = document.createElement("div");
  figures.className = "savings-figures";
  figures.append(
    figure("You paid", dollars(row.paid)),
    figure("This one", dollars(row.price)),
    figure(saves ? "You save" : "Costs", saves ? dollars(row.difference) : row.difference === 0 ? "Same" : `${dollars(-row.difference)} more`, saves ? "saves" : "costs-more"),
  );
  item.append(title, figures);
  return item;
}

const SAVINGS_ORDER_STORAGE = "shadeFinder.savingsOrder";

// The savings sort choice, remembered on this device. Storage can be
// blocked; then it starts as Oldest saved first and isn't remembered.
function loadSavingsOrder() {
  try {
    const saved = localStorage.getItem(SAVINGS_ORDER_STORAGE);
    return SAVINGS_ORDERS.includes(saved) ? saved : "oldest";
  } catch {
    return "oldest";
  }
}

function saveSavingsOrder(order) {
  try {
    localStorage.setItem(SAVINGS_ORDER_STORAGE, order);
  } catch {
    // Not remembered, but the order still applies for this visit.
  }
}

// "Ignore" on a left-out shade, for one the user doesn't want in savings.
function ignoreButton(skipped, name) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "secondary skipped-ignore";
  button.textContent = "Ignore";
  button.setAttribute("aria-label", `Ignore ${name} in savings`);
  button.addEventListener("click", () => {
    storeSavedShades(setIgnoreSavings(loadSavedShades(), skipped.id, true));
    renderSavings();
  });
  return button;
}

// A saved shade savings had to leave out, with why and an Ignore button. One
// saved without what the user paid gets a box to add it now.
function skippedItem(skipped) {
  const item = document.createElement("li");
  const name = `${skipped.brand} ${skipped.name}`;
  if (skipped.reason === "no-dollar-price") {
    item.append(`${name}: its price isn't listed in dollars, so it can't be compared. `, ignoreButton(skipped, name));
    return item;
  }
  const form = document.createElement("form");
  form.className = "skipped-paid-form";
  // The app's own message, since some phones don't show the browser's.
  form.noValidate = true;
  const label = document.createElement("label");
  label.textContent = `${name} was saved without what you paid. What did you pay? $`;
  const input = document.createElement("input");
  input.type = "number";
  input.min = "1";
  input.step = "0.01";
  input.inputMode = "decimal";
  input.placeholder = "e.g. 30";
  input.setAttribute("aria-label", `What you paid, to compare with ${name}`);
  label.append(input);
  const add = document.createElement("button");
  add.type = "submit";
  add.className = "secondary";
  add.textContent = "Add";
  const problem = document.createElement("p");
  problem.className = "hint";
  problem.setAttribute("role", "status");
  form.append(label, add, ignoreButton(skipped, name), problem);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const paid = parsePaidPrice(input.value);
    if (paid === null) {
      problem.textContent = "Type a price above $0, like 30.";
      return;
    }
    storeSavedShades(setPaidPrice(loadSavedShades(), skipped.id, paid));
    renderSavings();
  });
  item.append(form);
  return item;
}

function renderSavings() {
  const result = savingsAnalysis(loadSavedShades(), products);
  const text = $("savings-analysis");
  $("savings-total").hidden = result.cheaperCount === 0;
  $("savings-total-amount").textContent = dollars(result.totalSaved);
  // Sorting only helps with two or more rows.
  $("savings-sort-field").hidden = result.rows.length < 2;
  $("savings-rows").replaceChildren(...orderSavings(result.rows, $("savings-sort").value).map(savingsRow));
  $("savings-skipped").hidden = result.skipped.length === 0;
  $("savings-skipped-list").replaceChildren(...result.skipped.map(skippedItem));
  const ignored = result.ignoredIds.length;
  $("savings-ignored").hidden = ignored === 0;
  $("savings-ignored-text").textContent = `🙈 ${plural(ignored, "saved shade")} ignored here.`;
  if (result.rows.length === 0) {
    text.textContent =
      "Nothing to compare yet. On the Makeup tab, type what you paid in \"What did you pay for it?\", then tap ♡ Save on a cheaper match.";
  } else if (result.cheaperCount === 0) {
    text.textContent = `None of the ${plural(result.rows.length, "shade")} you saved with a price cost less than what you paid.`;
  } else {
    text.textContent = "";
  }
  text.hidden = text.textContent === "";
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

// Brings every ignored shade back into savings.
$("savings-unignore").addEventListener("click", () => {
  const shades = loadSavedShades();
  storeSavedShades(shades.reduce((list, shade) => setIgnoreSavings(list, shade.id, false), shades));
  renderSavings();
});

$("savings-sort").value = loadSavingsOrder();
$("savings-sort").addEventListener("change", () => {
  saveSavingsOrder($("savings-sort").value);
  renderSavings();
});

renderPalette();
renderSkincare();
renderShades();
renderSavings();
