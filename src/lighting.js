// "Fix the lighting": a white spot in the photo, like a sheet of paper, shows
// how the light tinted everything (orange under a lamp, blue in shade). The
// tint is undone by scaling each color channel so the white spot reads as
// white again, the same way a camera's white balance works. The scaling is
// done on light intensity (linear RGB), not on the 0–255 numbers, since those
// are spaced for how eyes see brightness, not for how light adds up.

// The color a sheet of white paper usually reads as in good daylight.
const PAPER_WHITE = 240;
// Limits on what counts as a white spot: bright enough to measure, and not
// so colorful that it's probably the makeup or the case. Warm indoor light
// can tint white paper quite orange, so the color limit is generous.
const MIN_WHITE_BRIGHTNESS = 0.3;
const MAX_WHITE_SATURATION = 0.5;
// The most any channel is boosted, so a very dim channel isn't blown out.
const MAX_GAIN = 5;

function toLinear(value) {
  const v = value / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

function fromLinear(value) {
  const v = Math.min(1, Math.max(0, value));
  return 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
}

// Why this spot can't be used as white, or null when it can.
export function whiteSpotProblem({ r, g, b }) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max / 255 < MIN_WHITE_BRIGHTNESS) {
    return "That spot is too dark to use as white. Tap a white sheet of paper or a napkin in good light.";
  }
  if ((max - min) / max > MAX_WHITE_SATURATION) {
    return "That spot is too colorful to be white. Tap a white sheet of paper or a napkin, not the makeup or its case.";
  }
  return null;
}

// The color as it would look if the white spot were plain white paper.
export function correctForWhite(rgb, white) {
  const target = toLinear(PAPER_WHITE);
  const fix = (channel) => {
    const gain = Math.min(MAX_GAIN, target / Math.max(toLinear(white[channel]), 1e-6));
    return fromLinear(toLinear(rgb[channel]) * gain);
  };
  return { r: fix("r"), g: fix("g"), b: fix("b") };
}

// "warm", "cool", or "neutral": which way the light tinted the white spot, to
// tell the user what was corrected.
export function lightTint({ r, b }) {
  if (r - b > 15) {
    return "warm";
  }
  if (b - r > 15) {
    return "cool";
  }
  return "neutral";
}
