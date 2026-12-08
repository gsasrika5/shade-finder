// The first-visit setup: three quick questions (skin tone and undertone, skin
// type and concerns, looks) that fill in the same choices Analysis uses. It
// opens by itself only for someone who has never finished or skipped it and
// hasn't set any of those choices on Analysis.
import { loadSkin } from "./foundation-finder.js?v=515d1ce";
import { loadPalette } from "./palette.js?v=515d1ce";
import { loadSkincareProfile } from "./skincare-finder.js?v=515d1ce";

const SETUP_STORAGE = "shadeFinder.setupDone";

// Whether to open the setup. If browser storage can't be read, it can't be
// remembered either, so the setup would open every time; it stays closed.
export function needsSetup() {
  try {
    if (localStorage.getItem(SETUP_STORAGE) !== null) {
      return false;
    }
  } catch {
    return false;
  }
  const skin = loadSkin();
  const skincare = loadSkincareProfile();
  const palette = loadPalette();
  const hasChoices =
    skin.toneHex !== null ||
    skin.undertone !== null ||
    skincare.skinType !== null ||
    skincare.concerns.length > 0 ||
    palette.looks.length > 0 ||
    palette.colors.length > 0;
  return !hasChoices;
}

// outcome is "finished" or "skipped"; either way the setup won't open by itself again.
export function rememberSetup(outcome) {
  try {
    localStorage.setItem(SETUP_STORAGE, outcome);
  } catch {
    // Not remembered; needsSetup stays false when storage is blocked anyway.
  }
}
