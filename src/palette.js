// "Your looks & colors": the makeup looks the user is going for and the color
// families they think suit them, saved on this device. Lipsticks and blushes
// in those colors get flagged; foundations don't, since a foundation should
// match the user's skin, not a look.
import { colorName, hexToRgb } from "./color.js";
import { priceInDollars } from "./product-details.js";

const PALETTE_STORAGE = "shadeFinder.palette";
const PICKS_PER_COLOR = 3;
export const PALETTE_CATEGORIES = ["lipstick", "blush"];

// Color families for lipstick and blush, named the way the app names a tapped
// color, so a product's color can be compared with them.
export const COLOR_FAMILIES = ["nude", "peach", "light pink", "pink", "rose", "mauve", "coral", "hot pink", "red", "deep red", "berry"];

// Each look stands for a few color families.
export const LOOKS = [
  { id: "natural", label: "🌿 Natural", colors: ["nude", "peach", "light pink"] },
  { id: "soft-glam", label: "✨ Soft glam", colors: ["rose", "mauve", "nude", "pink"] },
  { id: "bold", label: "💋 Bold", colors: ["red", "deep red", "berry", "hot pink"] },
  { id: "warm", label: "☀️ Warm & sunny", colors: ["coral", "peach", "nude"] },
  { id: "cool", label: "🌸 Cool & romantic", colors: ["pink", "light pink", "rose", "berry"] },
];

export const emptyPalette = Object.freeze({ looks: [], colors: [] });

// Every color family the user's looks and colors add up to.
export function paletteColors(palette) {
  const fromLooks = LOOKS.filter((look) => palette.looks.includes(look.id)).flatMap((look) => look.colors);
  return [...new Set([...palette.colors, ...fromLooks])];
}

// The product's color family when it's a lipstick or blush in the palette,
// or null.
export function paletteMatch(product, palette) {
  if (!PALETTE_CATEGORIES.includes(product.category)) {
    return null;
  }
  const family = colorName(hexToRgb(product.shadeHex));
  return paletteColors(palette).includes(family) ? family : null;
}

// A few real lipsticks and blushes for each chosen color (up to four colors),
// one shade per product, cheapest in dollars first: [{ color, products }].
export function palettePicks(palette, products, { isHidden = () => false } = {}) {
  return paletteColors(palette)
    .slice(0, 4)
    .map((color) => {
      const seenLines = new Set();
      const picks = products
        .filter((product) => PALETTE_CATEGORIES.includes(product.category) && !isHidden(product))
        .filter((product) => colorName(hexToRgb(product.shadeHex)) === color)
        .sort((a, b) => (priceInDollars(a) ?? Infinity) - (priceInDollars(b) ?? Infinity))
        .filter((product) => {
          if (seenLines.has(product.lineId)) {
            return false;
          }
          seenLines.add(product.lineId);
          return true;
        })
        .slice(0, PICKS_PER_COLOR);
      return { color, products: picks };
    });
}

// Browser storage can be blocked (for example in private windows); the app
// then starts with nothing picked and just doesn't remember. Only known looks
// and colors are kept.
export function loadPalette() {
  try {
    const saved = JSON.parse(localStorage.getItem(PALETTE_STORAGE) ?? "null");
    const known = (list, allowed) => (Array.isArray(list) ? list.filter((item) => allowed.includes(item)) : []);
    return {
      looks: known(saved?.looks, LOOKS.map((look) => look.id)),
      colors: known(saved?.colors, COLOR_FAMILIES),
    };
  } catch {
    return { looks: [], colors: [] };
  }
}

export function savePalette(palette) {
  try {
    localStorage.setItem(PALETTE_STORAGE, JSON.stringify(palette));
  } catch {
    // Not remembered, but it still applies for this visit.
  }
}
