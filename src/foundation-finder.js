// The foundation finder on the Analysis tab: real foundation shades closest
// to the user's skin tone, with ones whose name says they suit the user's
// undertone moved up. The skin tone and undertone are saved on this device.
import { colorDistance, findClosestProducts, hexToRgb } from "./color.js?v=515d1ce";

const SKIN_STORAGE = "shadeFinder.skin";
const MAX_FOUNDATIONS = 6;
export const UNDERTONES = ["warm", "neutral", "cool"];

// Typical skin tones from very fair to very deep, for tapping instead of a photo.
export const SKIN_TONES = [
  { name: "Very fair", hex: "#f6d8c4" },
  { name: "Fair", hex: "#f0c8ae" },
  { name: "Light", hex: "#e8b796" },
  { name: "Light medium", hex: "#d9a07a" },
  { name: "Medium", hex: "#c68a63" },
  { name: "Tan", hex: "#b07650" },
  { name: "Deep tan", hex: "#95603f" },
  { name: "Deep", hex: "#7a4b31" },
  { name: "Very deep", hex: "#5f3925" },
  { name: "Darkest", hex: "#452819" },
];

// Words and shade codes (like "3W", "C2", "1N") in a shade's name that say
// its undertone. Only clear signals count.
const UNDERTONE_SIGNS = {
  warm: /\bwarm|\bgolden|\byellow|\bhoney|\bpeach|\b\d+(\.\d+)?\s?w\d?\b|\bw\d\b/i,
  cool: /\bcool|\bpink|\brosy?\b|\b\d+(\.\d+)?\s?c\d?\b|\bc\d\b/i,
  neutral: /\bneutral|\b\d+(\.\d+)?\s?n\d?\b|\bn\d\b/i,
};

// "warm", "neutral", or "cool" when the shade's name says so, or null when
// it doesn't or points more than one way.
export function shadeUndertone(shadeName) {
  if (!shadeName) {
    return null;
  }
  const found = UNDERTONES.filter((undertone) => UNDERTONE_SIGNS[undertone].test(shadeName));
  return found.length === 1 ? found[0] : null;
}

// The database files these under foundation too, but they aren't one.
const NOT_FOUNDATION = /concealer|powder|primer|contour|highlight|bronz|mixer|correct|setting|blush/i;

// Up to six real foundations closest to the skin tone, one shade per product,
// each with its undertone (or null) and whether it matches the user's. With
// an undertone picked, matching shades come first, then the rest, closest
// first within each.
export function findFoundations(skinRgb, undertone, products, { isHidden = () => false } = {}) {
  const shown = products.filter((product) => !isHidden(product) && !NOT_FOUNDATION.test(product.productName));
  const close = findClosestProducts(skinRgb, shown, { category: "foundation", limit: Infinity }).map((product) => {
    const own = shadeUndertone(product.shade);
    return { ...product, undertone: own, undertoneMatch: undertone !== null && own === undertone };
  });
  if (undertone !== null) {
    close.sort((a, b) => Number(b.undertoneMatch) - Number(a.undertoneMatch) || a.distance - b.distance);
  }
  return close.slice(0, MAX_FOUNDATIONS);
}

// Whether a color could be skin. The range comes from the 1,718 real
// foundation shades, fairest to deepest: all have a hue of 2–48° (98% 12–39°),
// saturation from 0.095 (none are gray), and brightness from 0.2 up. It's set
// a little wider for lighting, because wrongly rejecting someone's skin is
// worse than letting a look-alike through (dark brown hair and a beige wall
// can still pass). There's no upper limit on saturation: some of the deepest
// shades are as rich as a color gets, and hue already rules out vivid colors
// like red lipstick.
const SKIN_RANGE = { maxHue: 55, minSaturation: 0.08, minBrightness: 0.12 };

export function looksLikeSkin({ r, g, b }) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const brightness = max / 255;
  const saturation = max === 0 ? 0 : (max - min) / max;
  let hue = 0;
  if (max !== min) {
    if (max === r) {
      hue = (((g - b) / (max - min)) * 60 + 360) % 360;
    } else if (max === g) {
      hue = ((b - r) / (max - min)) * 60 + 120;
    } else {
      hue = ((r - g) / (max - min)) * 60 + 240;
    }
  }
  return hue <= SKIN_RANGE.maxHue && saturation >= SKIN_RANGE.minSaturation && brightness >= SKIN_RANGE.minBrightness;
}

// The listed skin tone closest to a color read from a photo, to name it.
export function nearestSkinTone(rgb) {
  return [...SKIN_TONES].sort((a, b) => colorDistance(rgb, hexToRgb(a.hex)) - colorDistance(rgb, hexToRgb(b.hex)))[0];
}

// Browser storage can be blocked; the finder then starts empty and just
// doesn't remember. Only a plain #rrggbb tone and a known undertone load.
export function loadSkin() {
  try {
    const saved = JSON.parse(localStorage.getItem(SKIN_STORAGE) ?? "null");
    return {
      toneHex: typeof saved?.toneHex === "string" && /^#[0-9a-f]{6}$/i.test(saved.toneHex) ? saved.toneHex : null,
      undertone: UNDERTONES.includes(saved?.undertone) ? saved.undertone : null,
      fromPhoto: saved?.fromPhoto === true,
    };
  } catch {
    return { toneHex: null, undertone: null, fromPhoto: false };
  }
}

export function saveSkin(skin) {
  try {
    localStorage.setItem(SKIN_STORAGE, JSON.stringify(skin));
  } catch {
    // Not remembered, but it still works for this visit.
  }
}
