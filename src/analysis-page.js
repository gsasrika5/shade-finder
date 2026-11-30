// The Analysis page: draws the three cards from what's saved on this device.
import { skincareAnalysis, savingsAnalysis, shadeAnalysis } from "./analysis.js";
import { loadAvoidList } from "./avoid-list.js";
import { loadMyProducts } from "./my-products.js";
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

renderSkincare();
renderShades();
renderSavings();
