// The "My saved shades" page: every shade the user saved on the main page,
// with the same details as a match, how much switching to it saves compared
// with what they paid, and a way to remove each one. The total saved sits at
// the top, with a choice of how to sort the shades.
import { colorName, hexToRgb } from "./color.js?v=515d1ce";
import { loadAvoidList, makeupPart } from "./avoid-list.js?v=515d1ce";
import { ingredientsCheck } from "./makeup-ingredients.js?v=515d1ce";
import { priceText, productPhoto, productTags } from "./product-details.js?v=515d1ce";
import { products } from "./products.js?v=515d1ce";
import { loadSavedShades, setIgnoreSavings, setPaidPrice, storeSavedShades, toggleSavedShade } from "./saved-shades.js?v=515d1ce";
import { orderSavedEntries, parsePaidPrice, SAVINGS_ORDERS, savingsSummary, shadeSavings } from "./savings.js?v=515d1ce";
import { describeDifference } from "./shade-difference.js?v=515d1ce";
import { shopLinksLine } from "./shop-links.js?v=515d1ce";
import { showSavedCount } from "./side-menu.js?v=515d1ce";
import { splitSwatch } from "./swatch.js?v=515d1ce";

const $ = (id) => document.getElementById(id);
const savedList = $("saved-list");
const savedEmpty = $("saved-empty");
const flagsNote = $("saved-flags-note");
const sortSelect = $("savings-sort");
const SAVINGS_ORDER_STORAGE = "shadeFinder.savingsOrder";

let savedShades = loadSavedShades();
const avoidList = makeupPart(loadAvoidList());

function dollars(amount) {
  return Number.isInteger(amount) ? `$${amount}` : `$${amount.toFixed(2)}`;
}

function plural(count, word) {
  return `${count} ${count === 1 ? word : `${word}s`}`;
}

// Saves a change to the saved shades and draws the page again.
function update(changedShades) {
  savedShades = changedShades;
  storeSavedShades(savedShades);
  showSavedCount(savedShades.length);
  renderSavedShades();
}

function removeShade(productId) {
  update(toggleSavedShade(savedShades, productId));
}

// The sort choice, remembered on this device. Storage can be blocked; then
// it starts as Oldest saved first and isn't remembered.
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

// Shades saved before tapped colors were remembered show just their own color.
function shadeSwatch(shade, product) {
  if (shade.yourColor) {
    return splitSwatch(shade.yourColor, product.shadeHex, `Your color next to ${product.name}`, {
      className: "product-image",
      withLabels: true,
    });
  }
  const swatch = document.createElement("div");
  swatch.className = "product-image";
  swatch.style.background = product.shadeHex;
  swatch.setAttribute("role", "img");
  swatch.setAttribute("aria-label", `${product.name} shade`);
  return swatch;
}

// One labeled number, like "You paid / $30".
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

function smallButton(label, ariaLabel, onClick, type = "button") {
  const button = document.createElement("button");
  button.type = type;
  button.className = "secondary savings-small-button";
  button.textContent = label;
  button.setAttribute("aria-label", ariaLabel);
  if (onClick) {
    button.addEventListener("click", onClick);
  }
  return button;
}

// A saved shade's savings, on its card: the three numbers when it's compared;
// a box to add what the user paid when it was saved without it; or why it
// isn't counted. Any shade can be left out of the total with "Don't count".
function savingsLine(shade, product, savings) {
  const line = document.createElement("div");
  line.className = "card-savings";
  const name = product.name;
  const dontCount = () =>
    smallButton("Don't count", `Don't count ${name} in savings`, () => update(setIgnoreSavings(savedShades, shade.id, true)));

  if (savings.status === "compared") {
    const saves = savings.difference > 0;
    const figures = document.createElement("div");
    figures.className = "savings-figures";
    figures.append(
      figure("You paid", dollars(savings.paid)),
      figure("This one", dollars(savings.price)),
      saves
        ? figure("You save", dollars(savings.difference), "saves")
        : figure("Costs", savings.difference === 0 ? "Same" : `${dollars(-savings.difference)} more`, "costs-more"),
    );
    line.append(figures);
    return line;
  }
  if (savings.status === "ignored") {
    line.append(
      "Not counted in your savings. ",
      smallButton("Count it", `Count ${name} in savings`, () => update(setIgnoreSavings(savedShades, shade.id, false))),
    );
    return line;
  }
  if (savings.status === "no-dollar-price") {
    line.append("Its price isn't listed in dollars, so it isn't counted in savings. ", dontCount());
    return line;
  }
  const form = document.createElement("form");
  form.className = "skipped-paid-form";
  // The app's own message, since some phones don't show the browser's.
  form.noValidate = true;
  const label = document.createElement("label");
  label.textContent = "Saved without what you paid. What did you pay? $";
  const input = document.createElement("input");
  input.type = "number";
  input.min = "1";
  input.step = "0.01";
  input.inputMode = "decimal";
  input.placeholder = "e.g. 30";
  input.setAttribute("aria-label", `What you paid, to compare with ${name}`);
  label.append(input);
  const problem = document.createElement("p");
  problem.className = "hint";
  problem.setAttribute("role", "status");
  form.append(label, smallButton("Add", `Add what you paid for ${name}`, null, "submit"), dontCount(), problem);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const paid = parsePaidPrice(input.value);
    if (paid === null) {
      problem.textContent = "Type a price above $0, like 30.";
      return;
    }
    update(setPaidPrice(savedShades, shade.id, paid));
  });
  line.append(form);
  return line;
}

function savedCard(shade, product, savings) {
  const item = document.createElement("li");
  item.className = "product-card";
  item.innerHTML = `
    <div class="product-info">
      <p class="product-brand"></p>
      <p class="product-name"></p>
      <p class="product-meta"><span class="product-price"></span></p>
      <p class="saved-note"></p>
      <button type="button" class="secondary saved-remove">Remove</button>
    </div>`;
  item.prepend(shadeSwatch(shade, product));
  item.querySelector(".product-brand").textContent = product.brand;
  item.querySelector(".product-name").textContent = product.name;
  item.querySelector(".product-price").textContent = priceText(product);
  if (shade.yourColor && shade.match !== undefined) {
    const difference = describeDifference(hexToRgb(shade.yourColor), hexToRgb(product.shadeHex));
    item.querySelector(".saved-note").textContent =
      `${shade.match}% match to your ${colorName(hexToRgb(shade.yourColor))}: ${difference[0].toLowerCase()}${difference.slice(1)}`;
  }
  const tags = productTags(product);
  if (tags) {
    item.querySelector(".product-meta").after(tags);
  }
  const photo = productPhoto(product);
  if (photo) {
    item.querySelector(".product-info").prepend(photo);
  }
  item.querySelector(".saved-note").after(savingsLine(shade, product, savings));
  item.querySelector(".saved-remove").before(shopLinksLine(product));
  item.querySelector(".saved-remove").before(ingredientsCheck(product, avoidList));
  const removeButton = item.querySelector(".saved-remove");
  removeButton.setAttribute("aria-label", `Remove ${product.name} from Saved makeup`);
  removeButton.addEventListener("click", () => removeShade(product.id));
  return item;
}

// The total at the top, what it's based on, any shades not counted, and
// Sort by once there are shades to order.
function renderSummary(entries) {
  const summary = savingsSummary(entries.map(({ savings }) => savings));
  $("saved-savings").hidden = entries.length === 0;
  $("savings-total").hidden = summary.cheaperCount === 0;
  $("savings-total-amount").textContent = dollars(summary.totalSaved);
  $("savings-note").textContent =
    summary.comparedCount === 0
      ? "💰 To see what you'd save, type what you paid in \"What did you pay for it?\" on the Makeup tab before saving, or add it on a shade below."
      : `Based on ${plural(summary.comparedCount, "shade")} with a price to compare. Prices are from 2018 data, so check today's price.`;
  $("savings-ignored").hidden = summary.ignoredCount === 0;
  $("savings-ignored-text").textContent = `🙈 ${plural(summary.ignoredCount, "shade")} not counted. `;
  $("savings-sort-field").hidden = entries.length < 2;
}

function renderSavedShades() {
  // Skips shades that no longer match a product, such as ones saved from the
  // made-up sample products the app used before real ones.
  const entries = savedShades
    .map((shade) => ({ shade, product: products.find((product) => product.id === shade.id) }))
    .filter(({ product }) => product)
    .map((entry) => ({ ...entry, savings: shadeSavings(entry.shade, entry.product) }));
  savedEmpty.hidden = entries.length > 0;
  flagsNote.hidden = entries.length === 0;
  renderSummary(entries);
  savedList.replaceChildren(
    ...orderSavedEntries(entries, sortSelect.value).map(({ shade, product, savings }) => savedCard(shade, product, savings)),
  );
}

sortSelect.value = loadSavingsOrder();
sortSelect.addEventListener("change", () => {
  saveSavingsOrder(sortSelect.value);
  renderSavedShades();
});
// Counts every ignored shade in savings again.
$("savings-unignore").addEventListener("click", () =>
  update(savedShades.reduce((list, shade) => setIgnoreSavings(list, shade.id, false), savedShades)),
);

renderSavedShades();
