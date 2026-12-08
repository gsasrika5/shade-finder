// The first-visit setup page: one question per step, answers kept here until
// Finish, then saved where Analysis and the routine read them. Skip leaves
// everything as it was. Either way the setup won't open by itself again.
import { chip } from "./chips.js?v=e3ad77a";
import { loadSkin, saveSkin, SKIN_TONES, UNDERTONES } from "./foundation-finder.js?v=e3ad77a";
import { LOOKS, loadPalette, savePalette } from "./palette.js?v=e3ad77a";
import { rememberSetup } from "./setup.js?v=e3ad77a";
import { CONCERNS, loadSkincareProfile, saveSkincareProfile, SKIN_TYPES } from "./skincare-finder.js?v=e3ad77a";

const STEPS = 3;
const $ = (id) => document.getElementById(id);

// Starts from what's already saved, so "Set up again" shows current answers.
const savedSkin = loadSkin();
let skin = { ...savedSkin };
let skincare = loadSkincareProfile();
let palette = loadPalette();
let step = 1;

const toggle = (list, item) => (list.includes(item) ? list.filter((other) => other !== item) : [...list, item]);
const capitalized = (word) => word[0].toUpperCase() + word.slice(1);

function render() {
  $("setup-tone-choices").replaceChildren(
    ...SKIN_TONES.map((tone) =>
      chip(tone.name, skin.toneHex === tone.hex && !skin.fromPhoto, () => {
        skin = skin.toneHex === tone.hex && !skin.fromPhoto ? { ...skin, toneHex: null } : { ...skin, toneHex: tone.hex, fromPhoto: false };
        render();
      }, tone.hex),
    ),
  );
  $("setup-undertone-choices").replaceChildren(
    ...[...UNDERTONES, null].map((undertone) =>
      chip(undertone === null ? "Not sure" : capitalized(undertone), skin.undertone === undertone, () => {
        skin = { ...skin, undertone };
        render();
      }),
    ),
  );
  $("setup-skin-type-choices").replaceChildren(
    ...SKIN_TYPES.map((type) =>
      chip(type.label, skincare.skinType === type.id, () => {
        skincare = { ...skincare, skinType: skincare.skinType === type.id ? null : type.id };
        render();
      }),
    ),
  );
  $("setup-concern-choices").replaceChildren(
    ...CONCERNS.map((concern) =>
      chip(concern.label, skincare.concerns.includes(concern.id), () => {
        skincare = { ...skincare, concerns: toggle(skincare.concerns, concern.id) };
        render();
      }),
    ),
  );
  $("setup-look-choices").replaceChildren(
    ...LOOKS.map((look) =>
      chip(look.label, palette.looks.includes(look.id), () => {
        palette = { ...palette, looks: toggle(palette.looks, look.id) };
        render();
      }),
    ),
  );
  for (let number = 1; number <= STEPS; number += 1) {
    $(`setup-step-${number}`).hidden = number !== step;
  }
  $("setup-progress").textContent = `Step ${step} of ${STEPS}`;
  $("setup-back").hidden = step === 1;
  $("setup-next").textContent = step === STEPS ? "Finish and see my recommendations" : "Next →";
}

function finish() {
  // A skin tone read from a photo on Analysis stays unless a tone was picked here.
  saveSkin(skin.toneHex === savedSkin.toneHex ? { ...skin, fromPhoto: savedSkin.fromPhoto } : skin);
  saveSkincareProfile(skincare);
  savePalette(palette);
  rememberSetup("finished");
  location.assign("analysis.html");
}

$("setup-next").addEventListener("click", () => {
  if (step === STEPS) {
    finish();
    return;
  }
  step += 1;
  render();
  window.scrollTo({ top: 0 });
});
$("setup-back").addEventListener("click", () => {
  step -= 1;
  render();
});
$("setup-skip").addEventListener("click", () => {
  rememberSetup("skipped");
  location.assign("index.html");
});

render();
