// The My preferences page: the user's name, the choices the Makeup and
// Skincare tabs remember, a summary of the avoid lists, hidden products, and
// a way to clear everything. Each change is saved right away, and the tabs
// read it the next time they open.
import { describeAvoidList, loadAvoidList, makeupPart } from "./avoid-list.js?v=515d1ce";
import { HIDE_REASONS, loadHiddenProducts, showProductAgain, storeHiddenProducts } from "./hidden-products.js?v=515d1ce";
import { loadPreferences, savePreferences } from "./preferences.js?v=515d1ce";
import { cleanName, forgetEverything, loadProfileName, saveProfileName } from "./profile.js?v=515d1ce";
import { parsePaidPrice } from "./savings.js?v=515d1ce";
import { refreshMenuCounts, showGreeting } from "./side-menu.js?v=515d1ce";
import { loadGentleOnly, loadSkincareMaxPrice, saveGentleOnly, saveSkincareMaxPrice } from "./skincare-choices.js?v=515d1ce";
import { loadSortChoice, saveSortChoice } from "./sorting.js?v=515d1ce";

const nameInput = document.getElementById("profile-name");
const makeupMaxPrice = document.getElementById("makeup-max-price");
const makeupSort = document.getElementById("makeup-sort");
const skincareMaxPrice = document.getElementById("skincare-max-price-preference");
const gentleOnly = document.getElementById("skincare-gentle-preference");
const makeupAvoid = document.getElementById("makeup-avoid-preference");
const skincareAvoid = document.getElementById("skincare-avoid-preference");
const hiddenEmpty = document.getElementById("hidden-preferences-empty");
const hiddenList = document.getElementById("hidden-preferences-list");
const clearButton = document.getElementById("clear-everything");
const status = document.getElementById("preferences-status");

let hiddenProducts = loadHiddenProducts();

function renderHiddenProducts() {
  hiddenEmpty.hidden = hiddenProducts.length > 0;
  hiddenList.replaceChildren(
    ...hiddenProducts.map((hidden) => {
      const item = document.createElement("li");
      const name = document.createElement("span");
      name.textContent = `${hidden.brand} ${hidden.productName} · ${HIDE_REASONS[hidden.reason]}`;
      const showButton = document.createElement("button");
      showButton.type = "button";
      showButton.className = "secondary";
      showButton.textContent = "Show again";
      showButton.setAttribute("aria-label", `Show ${hidden.brand} ${hidden.productName} again`);
      showButton.addEventListener("click", () => {
        hiddenProducts = showProductAgain(hiddenProducts, hidden.lineId);
        storeHiddenProducts(hiddenProducts);
        renderHiddenProducts();
        status.textContent = `${hidden.brand} ${hidden.productName} will show in your matches again.`;
      });
      item.append(name, showButton);
      return item;
    }),
  );
}

// Fills every field from what's saved.
function render() {
  nameInput.value = loadProfileName();
  makeupMaxPrice.value = loadPreferences().maxPrice ?? "";
  makeupSort.value = loadSortChoice();
  skincareMaxPrice.value = loadSkincareMaxPrice() ?? "";
  gentleOnly.checked = loadGentleOnly();
  const avoidList = loadAvoidList();
  makeupAvoid.textContent = describeAvoidList(makeupPart(avoidList));
  skincareAvoid.textContent = describeAvoidList(avoidList);
  hiddenProducts = loadHiddenProducts();
  renderHiddenProducts();
}

nameInput.addEventListener("input", () => {
  const name = cleanName(nameInput.value);
  saveProfileName(name);
  showGreeting(name);
});
// An empty, zero, negative, or non-number price means "any price".
makeupMaxPrice.addEventListener("input", () => {
  savePreferences({ ...loadPreferences(), maxPrice: parsePaidPrice(makeupMaxPrice.value) });
});
makeupSort.addEventListener("change", () => saveSortChoice(makeupSort.value));
skincareMaxPrice.addEventListener("input", () => saveSkincareMaxPrice(parsePaidPrice(skincareMaxPrice.value)));
gentleOnly.addEventListener("change", () => saveGentleOnly(gentleOnly.checked));

clearButton.addEventListener("click", () => {
  const sure = window.confirm(
    "Clear everything Shade Atelier saved on this device? Your saved makeup, saved skincare and its notes, " +
      "avoid lists, hidden products, and preferences will be deleted. This can't be undone.",
  );
  if (!sure) {
    status.textContent = "Nothing was cleared.";
    return;
  }
  try {
    forgetEverything(localStorage);
    forgetEverything(sessionStorage);
  } catch {
    status.textContent = "Couldn't clear your data. Your browser may be blocking storage for this site.";
    return;
  }
  render();
  showGreeting("");
  refreshMenuCounts();
  status.textContent = "Cleared. Shade Atelier is back to how it was the first time you opened it.";
});

render();
