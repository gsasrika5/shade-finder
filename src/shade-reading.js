// How the Makeup tab reads a color from a photo. Shared with the benchmark so
// it scores photos exactly the way the app sees them.
import { averageColor } from "./color.js?v=d05706c";

// Photos are shrunk to at most this width before any color is read.
export const MAX_PHOTO_WIDTH = 800;
// A tap averages the pixels in a square this many pixels out from the tap.
export const SAMPLE_RADIUS = 6;

// The size a photo is drawn at before its colors are read.
export function readingSize(width, height) {
  const scale = Math.min(1, MAX_PHOTO_WIDTH / width);
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

// The color the app reads where the user tapped (x, y in the drawn photo).
export function tappedColor(imageData, x, y) {
  return averageColor(imageData, x, y, SAMPLE_RADIUS);
}
