// Says in words how a match's color differs from the user's: lighter or
// darker, warmer or cooler, more vivid or more muted. Each part is measured in
// the same units as the match score (about 2 is barely noticeable, 10 or more
// is clearly different), so the words agree with the percentage.
import { colorDistance, rgbToLab } from "./color.js?v=c6e711a";

// Below this (barely noticeable), the whole difference is too small to describe.
const ALMOST_IDENTICAL = 2;
// A part this big or bigger is mentioned, so close matches still differ in words.
const NOTICEABLE = 1.5;
// Size words: under 8 is "slightly", 15 or more is "much".
const SLIGHT_BELOW = 8;
const MUCH_FROM = 15;
// Grays and near-grays have no reliable warmth, so it isn't judged below this vividness.
const MIN_CHROMA_FOR_WARMTH = 5;
// Warm makeup leans toward orange-yellow, about this hue angle in Lab.
const WARMEST_HUE = 60;

function chromaAndHue({ a, b }) {
  return { chroma: Math.hypot(a, b), hue: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 };
}

function hueGap(first, second) {
  const gap = Math.abs(first - second) % 360;
  return gap > 180 ? 360 - gap : gap;
}

// Each part of the difference: its size and the words for the match's side.
function differenceParts(yourRgb, matchRgb) {
  const yours = rgbToLab(yourRgb);
  const match = rgbToLab(matchRgb);
  const yourColor = chromaAndHue(yours);
  const matchColor = chromaAndHue(match);
  const parts = [
    { size: match.l - yours.l, more: "lighter", less: "darker" },
    { size: matchColor.chroma - yourColor.chroma, more: "more vivid", less: "more muted" },
  ];
  if (Math.min(yourColor.chroma, matchColor.chroma) >= MIN_CHROMA_FOR_WARMTH) {
    // How far the hue moved, in the same units as the other parts.
    const hueShift =
      2 * Math.sqrt(yourColor.chroma * matchColor.chroma) * Math.sin((hueGap(yourColor.hue, matchColor.hue) * Math.PI) / 360);
    const warmer = hueGap(matchColor.hue, WARMEST_HUE) < hueGap(yourColor.hue, WARMEST_HUE);
    parts.push({ size: warmer ? hueShift : -hueShift, more: "warmer", less: "cooler" });
  }
  return parts;
}

function sizeWord(size) {
  if (size < SLIGHT_BELOW) {
    return "slightly ";
  }
  return size >= MUCH_FROM ? "much " : "";
}

function joinWords(words) {
  if (words.length === 1) {
    return words[0];
  }
  return `${words.slice(0, -1).join(", ")}${words.length > 2 ? "," : ""} and ${words.at(-1)}`;
}

// e.g. "Slightly lighter and much more muted than yours" or "Almost identical to yours".
export function describeDifference(yourRgb, matchRgb) {
  if (colorDistance(yourRgb, matchRgb) < ALMOST_IDENTICAL) {
    return "Almost identical to yours";
  }
  const parts = differenceParts(yourRgb, matchRgb)
    .filter((part) => Math.abs(part.size) >= NOTICEABLE)
    .sort((first, second) => Math.abs(second.size) - Math.abs(first.size));
  if (parts.length === 0) {
    return "Very close to yours";
  }
  const sizes = parts.map((part) => sizeWord(Math.abs(part.size)));
  const directions = parts.map((part) => (part.size > 0 ? part.more : part.less));
  // "Slightly lighter and cooler", not "slightly lighter and slightly cooler".
  const sameSize = sizes.every((size) => size === sizes[0]);
  const words = sameSize
    ? [sizes[0] + directions[0], ...directions.slice(1)]
    : directions.map((direction, index) => sizes[index] + direction);
  const sentence = `${joinWords(words)} than yours`;
  return sentence[0].toUpperCase() + sentence.slice(1);
}
