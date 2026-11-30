// The side menu on every page: Makeup, Skincare, My preferences, Analysis,
// My products, Saved shades, and My ingredients to avoid, under a greeting
// with the user's name once they've set one. On every screen size it's hidden until the ☰ button
// slides it in; tapping outside it, ✕ Close menu, or Escape closes it again.
import { loadAvoidList, makeupPart, onAvoidListChange } from "./avoid-list.js";
import { loadMyProducts, onMyProductsChange } from "./my-products.js";
import { loadProfileName } from "./profile.js";
import { loadSavedShades } from "./saved-shades.js";

const menu = document.getElementById("side-menu");
const toggleButton = document.getElementById("menu-toggle");
const closeButton = document.getElementById("menu-close");
const backdrop = document.getElementById("menu-backdrop");

// "Hi, Sasrika!" under the app's name, or nothing until a name is set.
const greeting = document.createElement("p");
greeting.className = "side-menu-greeting";
const title = menu.querySelector(".side-menu-title");
const titleAndGreeting = document.createElement("div");
title.replaceWith(titleAndGreeting);
titleAndGreeting.append(title, greeting);

export function showGreeting(name) {
  greeting.textContent = name ? `Hi, ${name}!` : "";
  greeting.hidden = !name;
}

// Shows how many shades are saved. The Makeup and saved pages call this when
// the number changes.
export function showSavedCount(count) {
  for (const countText of document.querySelectorAll(".menu-saved-count")) {
    countText.textContent = String(count);
  }
}

// How many ingredients the user added to their avoid list, makeup and
// skincare together.
function showAvoidCount(avoidList) {
  const count = avoidList.custom.length + makeupPart(avoidList).custom.length;
  for (const countText of document.querySelectorAll(".menu-avoid-count")) {
    countText.textContent = String(count);
  }
}

// How many skincare products are saved in My products.
function showMyProductsCount(myProducts) {
  for (const countText of document.querySelectorAll(".menu-my-products-count")) {
    countText.textContent = String(myProducts.length);
  }
}

// Reads every count again, for when saved data changed all at once.
export function refreshMenuCounts() {
  showSavedCount(loadSavedShades().length);
  showAvoidCount(loadAvoidList());
  showMyProductsCount(loadMyProducts());
}

function setOpen(open) {
  menu.classList.toggle("open", open);
  backdrop.hidden = !open;
  toggleButton.setAttribute("aria-expanded", String(open));
  // A closed menu is off screen, so keyboards and screen readers skip it too.
  menu.inert = !open;
  document.body.classList.toggle("menu-open", open);
}

function openMenu() {
  setOpen(true);
  menu.querySelector('a[aria-current="page"]')?.focus();
}

function closeMenu() {
  const wasOpen = menu.classList.contains("open");
  setOpen(false);
  if (wasOpen) {
    toggleButton.focus();
  }
}

toggleButton.addEventListener("click", () => (menu.classList.contains("open") ? closeMenu() : openMenu()));
closeButton.addEventListener("click", closeMenu);
backdrop.addEventListener("click", closeMenu);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menu.classList.contains("open")) {
    closeMenu();
  }
});

setOpen(false);
showGreeting(loadProfileName());
refreshMenuCounts();
onAvoidListChange(showAvoidCount);
onMyProductsChange(showMyProductsCount);
