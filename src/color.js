// Color helpers for comparing makeup shades the way people see them.
// Colors are compared in CIELAB space, where equal distances look roughly
// equally different to the eye (unlike raw RGB).

export function hexToRgb(hex) {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!match) {
    throw new Error(`Not a hex color: ${hex}`);
  }
  const value = parseInt(match[1], 16);
  return { r: (value >> 16) & 255, g: (value >> 8) & 255, b: value & 255 };
}

export function rgbToHex({ r, g, b }) {
  return "#" + [r, g, b].map((c) => Math.round(c).toString(16).padStart(2, "0")).join("");
}

function srgbToLinear(channel) {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function rgbToLab({ r, g, b }) {
  const lr = srgbToLinear(r);
  const lg = srgbToLinear(g);
  const lb = srgbToLinear(b);

  // sRGB to XYZ (D65), normalized by the reference white.
  const x = (lr * 0.4124 + lg * 0.3576 + lb * 0.1805) / 0.95047;
  const y = lr * 0.2126 + lg * 0.7152 + lb * 0.0722;
  const z = (lr * 0.0193 + lg * 0.1192 + lb * 0.9505) / 1.08883;

  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  return { l: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
}

// CIE76 color difference: about 2 is barely noticeable, 10+ is clearly different.
export function colorDistance(rgbA, rgbB) {
  const labA = rgbToLab(rgbA);
  const labB = rgbToLab(rgbB);
  return Math.hypot(labA.l - labB.l, labA.a - labB.a, labA.b - labB.b);
}

// Turns a color distance into a friendly 0–100 match score.
export function matchPercent(distance) {
  return Math.max(0, Math.round(100 - distance * 2));
}

// Averages the pixels in a square around (centerX, centerY) so one stray
// pixel (a highlight or speck of dust) doesn't decide the shade.
export function averageColor(imageData, centerX, centerY, radius) {
  const { width, height, data } = imageData;
  let r = 0;
  let g = 0;
  let b = 0;
  let count = 0;
  for (let y = Math.max(0, centerY - radius); y <= Math.min(height - 1, centerY + radius); y++) {
    for (let x = Math.max(0, centerX - radius); x <= Math.min(width - 1, centerX + radius); x++) {
      const i = (y * width + x) * 4;
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
      count++;
    }
  }
  if (count === 0) {
    throw new Error("Sample point is outside the image");
  }
  return { r: r / count, g: g / count, b: b / count };
}

// Matches below this score look clearly different, so they aren't shown.
export const MIN_MATCH_PERCENT = 70;

// Lipsticks and blushes come in the same colors, and the data has about six
// lipstick shades for every blush, so color alone can't tell them apart.
// When the closest match is one of them and the other has a shade within
// this many points of it, the app asks instead of guessing. Measured on
// slightly shifted real shades: blushes guessed wrong fell from 76% to 17%,
// while about two in three lipstick photos get asked.
const LIPSTICK_OR_BLUSH_GAP = 10;

// True when matches (closest first, from findClosestProducts) could as well
// be a lipstick as a blush.
export function couldBeLipstickOrBlush(matches) {
  const closest = matches[0];
  if (!closest || !["lipstick", "blush"].includes(closest.category)) {
    return false;
  }
  const other = closest.category === "lipstick" ? "blush" : "lipstick";
  return matches.some((match) => match.category === other && match.match >= closest.match - LIPSTICK_OR_BLUSH_GAP);
}

// excludeBrand leaves out the user's own brand, so matches are alternatives.
export function findClosestProducts(targetRgb, products, { category = "all", excludeBrand = "", limit = 6 } = {}) {
  const excluded = excludeBrand.trim().toLowerCase();
  return products
    .filter((product) => category === "all" || product.category === category)
    .filter((product) => excluded === "" || product.brand.toLowerCase() !== excluded)
    .map((product) => {
      const distance = colorDistance(targetRgb, hexToRgb(product.shadeHex));
      return { ...product, distance, match: matchPercent(distance) };
    })
    .filter((product) => product.match >= MIN_MATCH_PERCENT)
    .sort((a, b) => a.distance - b.distance)
    .filter(closestShadeOfEachLine())
    .slice(0, limit);
}

// Keeps only the closest shade of each product line (products are sorted
// closest first), so the matches are different products, not one lipstick's
// many shades.
function closestShadeOfEachLine() {
  const seenLines = new Set();
  return (product) => {
    const line = product.lineId ?? product.id;
    if (seenLines.has(line)) {
      return false;
    }
    seenLines.add(line);
    return true;
  };
}

// Everyday names for makeup colors, each with a typical shade. A color gets
// the name of whichever typical shade it looks closest to.
const namedShades = [
  { name: "red", hex: "#b0222a" },
  { name: "deep red", hex: "#7e1424" },
  { name: "berry", hex: "#5e1a33" },
  { name: "pink", hex: "#e08a9a" },
  { name: "light pink", hex: "#f4b5c1" },
  { name: "hot pink", hex: "#e0457b" },
  { name: "rose", hex: "#c66078" },
  { name: "mauve", hex: "#9a5e6c" },
  { name: "nude", hex: "#b97a6d" },
  { name: "coral", hex: "#e0614f" },
  { name: "peach", hex: "#f2a58a" },
  { name: "light beige", hex: "#f0d2bd" },
  { name: "beige", hex: "#dbad8a" },
  { name: "caramel", hex: "#b98057" },
  { name: "deep brown", hex: "#5e3a28" },
  // Not makeup shades: these are what a tap on a case, cap, or background reads.
  { name: "black", hex: "#1a1a1a" },
  { name: "gray", hex: "#8a8a8a" },
  { name: "white", hex: "#f5f5f5" },
];

const PACKAGING_COLORS = ["black", "gray", "white"];

// True when the color is more likely packaging or background than makeup.
export function looksLikePackaging(rgb) {
  return PACKAGING_COLORS.includes(colorName(rgb));
}

// The typical shade for a color name, like "#5e1a33" for "berry", or null.
export function typicalHex(name) {
  return namedShades.find((shade) => shade.name === name)?.hex ?? null;
}

export function colorName(rgb) {
  let closest = namedShades[0];
  let closestDistance = Infinity;
  for (const shade of namedShades) {
    const distance = colorDistance(rgb, hexToRgb(shade.hex));
    if (distance < closestDistance) {
      closest = shade;
      closestDistance = distance;
    }
  }
  return closest.name;
}

// How colorful a color is: the gap between its strongest and weakest channel,
// so gray, black, and white score near 0 and hot pink scores high.
function colorfulness({ r, g, b }) {
  return Math.max(r, g, b) - Math.min(r, g, b);
}

const SPOT_GRID = 9;

// Where to start reading a new photo's color. The middle usually works, since
// photos are framed around the product. When the middle looks like packaging
// (a black case, a white background), this looks across the middle 60% of the
// photo for the most colorful spot instead, which is usually the makeup.
// Returns the middle if nothing else is more colorful.
export function startingSpot(imageData, radius) {
  const { width, height } = imageData;
  const middle = { x: Math.floor(width / 2), y: Math.floor(height / 2) };
  if (!looksLikePackaging(averageColor(imageData, middle.x, middle.y, radius))) {
    return middle;
  }
  let best = middle;
  let bestScore = -1;
  for (let row = 0; row < SPOT_GRID; row++) {
    for (let column = 0; column < SPOT_GRID; column++) {
      const x = Math.floor(width * (0.2 + (0.6 * column) / (SPOT_GRID - 1)));
      const y = Math.floor(height * (0.2 + (0.6 * row) / (SPOT_GRID - 1)));
      const color = averageColor(imageData, x, y, radius);
      if (!looksLikePackaging(color) && colorfulness(color) > bestScore) {
        best = { x, y };
        bestScore = colorfulness(color);
      }
    }
  }
  return best;
}
