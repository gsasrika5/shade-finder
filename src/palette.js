// "Your looks & colors": the makeup looks the user is going for and the color
// families they think suit them, saved on this device. Lipsticks and blushes
// in those colors get flagged; foundations don't, since a foundation should
// match the user's skin, not a look. The skin tone and undertone from the
// foundation finder suggest colors that suit the user and put them first.
import { colorDistance, colorName, hexToRgb } from "./color.js?v=ba21351";
import { nearestSkinTone, SKIN_TONES } from "./foundation-finder.js?v=ba21351";
import { priceInDollars } from "./product-details.js?v=ba21351";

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

// Color families that tend to flatter each undertone and skin depth, as
// these beauty guides describe them (checked 2026-12-03): warm undertones
// suit peaches, corals, warm nudes, and warm reds; cool ones cool pinks,
// mauves, and berries; neutral ones most colors, best in the middle. By
// depth, fair skin suits light, cool pinks, light-to-medium skin mauve and
// rose, and deep skin deep berries and deep reds. A guide, not a rule.
const ULTA_WARM = {
  name: "Ulta Beauty: Best lipsticks for warm undertones",
  url: "https://www.ulta.com/discover/beauty-education/lipsticks-for-warm-undertones",
};
const ULTA_COOL = {
  name: "Ulta Beauty: Best lipsticks for cool undertones (with a guide by skin depth)",
  url: "https://www.ulta.com/discover/beauty-education/lipsticks-for-cool-undertones",
};
const LOREAL_UNDERTONES = {
  name: "L'Oréal Paris: How to determine your undertone",
  url: "https://lorealparisusa.com/beauty-magazine/makeup/face-makeup/how-to-determine-undertones",
};
const UNDERTONE_COLORS = {
  warm: { colors: ["coral", "peach", "red", "nude"], sources: [ULTA_WARM, LOREAL_UNDERTONES] },
  cool: { colors: ["berry", "pink", "mauve", "hot pink", "light pink"], sources: [ULTA_COOL, LOREAL_UNDERTONES] },
  neutral: { colors: ["rose", "mauve", "nude", "red"], sources: [LOREAL_UNDERTONES] },
};
const DEPTH_COLORS = {
  fair: ["light pink", "pink"],
  medium: ["rose", "mauve"],
  deep: ["deep red", "berry"],
};
const DEPTH_SOURCES = [ULTA_COOL, ULTA_WARM];

// The pages behind "suits" for this skin: the undertone's, then skin
// depth's, each once.
export function suitsSources(skin) {
  const sources = [...(skin.undertone ? UNDERTONE_COLORS[skin.undertone].sources : []), ...(skin.toneHex ? DEPTH_SOURCES : [])];
  return [...new Set(sources)];
}

// "fair", "medium", or "deep" for a skin tone, from where its closest listed
// tone falls: the first three are fair, the next three medium, the rest deep.
export function skinDepth(toneHex) {
  const index = SKIN_TONES.indexOf(nearestSkinTone(hexToRgb(toneHex)));
  return index < 3 ? "fair" : index < 6 ? "medium" : "deep";
}

// How well a color family suits the user's skin: 2 for the undertone, plus 1
// for the skin depth. Returns { score, undertone, depth }, with undertone and
// depth set only when they count.
function suitability(color, skin) {
  const undertone = skin.undertone && UNDERTONE_COLORS[skin.undertone].colors.includes(color) ? skin.undertone : null;
  const depth = skin.toneHex && DEPTH_COLORS[skinDepth(skin.toneHex)].includes(color) ? skinDepth(skin.toneHex) : null;
  return { score: (undertone ? 2 : 0) + (depth ? 1 : 0), undertone, depth };
}

// "Suits your warm undertone and medium skin", or null when it doesn't suit.
export function suitsLabel(color, skin) {
  const { undertone, depth } = suitability(color, skin);
  if (undertone && depth) {
    return `Suits your ${undertone} undertone and ${depth} skin`;
  }
  if (undertone) {
    return `Suits your ${undertone} undertone`;
  }
  return depth ? `Suits ${depth} skin` : null;
}

// The color families that suit the user's skin tone ({ toneHex, undertone },
// either may be null), best first: undertone matters more than depth.
export function colorsThatSuit(skin) {
  return COLOR_FAMILIES.map((color) => ({ color, score: suitability(color, skin).score }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ color }) => color);
}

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
// one shade per product, cheapest in dollars first: [{ color, products,
// suits, closestToSkin }]. With the user's skin ({ toneHex, undertone }),
// colors that suit it come first (suits says how, or null), and nudes are
// ordered closest to their skin instead, since a nude should match it.
export function palettePicks(palette, products, { isHidden = () => false, skin = { toneHex: null, undertone: null } } = {}) {
  const score = (color) => suitability(color, skin).score;
  return paletteColors(palette)
    .sort((a, b) => score(b) - score(a))
    .slice(0, 4)
    .map((color) => {
      const seenLines = new Set();
      const closestToSkin = color === "nude" && skin.toneHex !== null;
      const skinRgb = closestToSkin ? hexToRgb(skin.toneHex) : null;
      const picks = products
        .filter((product) => PALETTE_CATEGORIES.includes(product.category) && !isHidden(product))
        .filter((product) => colorName(hexToRgb(product.shadeHex)) === color)
        .sort((a, b) =>
          closestToSkin
            ? colorDistance(hexToRgb(a.shadeHex), skinRgb) - colorDistance(hexToRgb(b.shadeHex), skinRgb)
            : (priceInDollars(a) ?? Infinity) - (priceInDollars(b) ?? Infinity),
        )
        .filter((product) => {
          if (seenLines.has(product.lineId)) {
            return false;
          }
          seenLines.add(product.lineId);
          return true;
        })
        .slice(0, PICKS_PER_COLOR);
      return { color, products: picks, suits: suitsLabel(color, skin), closestToSkin };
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
