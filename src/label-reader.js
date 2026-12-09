// Reads the ingredients off a photo of a product's label. The free Tesseract
// library (Apache 2.0 license) reads the text right in the browser, so the
// photo isn't uploaded anywhere; it's loaded from jsDelivr the first time it's
// needed, along with its English language data (a few megabytes).
//
// Reading isn't perfect on small, curved, or shiny print, so the text goes
// into a box the user can fix before the ingredients are checked.
import { splitIngredients } from "./online-lookup.js?v=d05706c";

const LIBRARY_URL = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.esm.min.js";
const MIN_LETTERS = 8;

// Returns the text in the photo. onProgress gets 0 to 1 while it reads.
export async function readTextFromPhoto(file, onProgress = () => {}) {
  const { default: Tesseract } = await import(LIBRARY_URL);
  const worker = await Tesseract.createWorker("eng", 1, {
    logger: (message) => {
      if (message.status === "recognizing text") {
        onProgress(message.progress);
      }
    },
  });
  try {
    const { data } = await worker.recognize(file);
    return data.text;
  } finally {
    await worker.terminate();
  }
}

// Words on labels that come after the ingredient list. "May contain" isn't
// one: in makeup it lists the colors, which are ingredients too.
const AFTER_INGREDIENTS = /\b(warnings?|caution|directions|how to use|distributed by|manufactured (by|for)|made in|net wt)\b/i;

// The ingredient list part of a label's text, on one line: from just after
// "Ingredients:" (or the whole text if there's no heading) to the first
// warning or address, with words split across lines joined back up.
export function ingredientsFromLabelText(text) {
  const heading = /ingr[eé]dien(t|te)s?\s*[:;.\-–]?/i.exec(text);
  let list = heading ? text.slice(heading.index + heading[0].length) : text;
  const end = AFTER_INGREDIENTS.exec(list);
  if (end) {
    list = list.slice(0, end.index);
  }
  return list
    .replace(/-\s*\n\s*(?=[a-z])/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// Splits the fixed-up text into single ingredients, skipping empty bits.
export function ingredientsFromText(text) {
  return splitIngredients(text)
    .map((ingredient) => ingredient.trim())
    .filter((ingredient) => /[a-z]/i.test(ingredient));
}

// The "📄 Read the ingredients label" button, its progress, and the box to fix
// the text. onIngredients gets the list (and, with askName, the name typed
// for the product) once the user taps Check. read can be swapped in tests.
export function labelReader({ onIngredients, askName = false, read = readTextFromPhoto }) {
  const reader = document.createElement("div");
  reader.className = "label-reader";
  reader.innerHTML = `
    <label class="secondary-upload label-photo-button">
      <input class="label-photo-input" type="file" accept="image/*" />
      📄 Read the ingredients label
    </label>
    <p class="hint label-status" role="status"></p>
    <form class="label-editor" hidden>
      <label class="label-name-field" hidden>
        Product name, for saving it (optional)
        <input class="label-name" maxlength="80" autocomplete="off" placeholder="e.g. CeraVe Moisturizing Cream" />
      </label>
      <label>
        Ingredients from your label (fix any mistakes)
        <textarea class="label-text" rows="5" maxlength="3000"></textarea>
      </label>
      <button type="submit">Check these ingredients</button>
    </form>`;
  const input = reader.querySelector(".label-photo-input");
  const status = reader.querySelector(".label-status");
  const editor = reader.querySelector(".label-editor");
  const textBox = reader.querySelector(".label-text");
  const nameBox = reader.querySelector(".label-name");
  reader.querySelector(".label-name-field").hidden = !askName;

  // Shows the box, so the user can type the list when the photo can't be read.
  function openEditor(text, message) {
    textBox.value = text;
    editor.hidden = false;
    status.textContent = message;
  }

  input.addEventListener("change", async () => {
    const file = input.files[0];
    input.value = "";
    if (!file) {
      return;
    }
    if (!file.type.startsWith("image/")) {
      status.textContent = "That file isn't a photo. Choose a JPG, PNG, or HEIC picture of the ingredients.";
      return;
    }
    editor.hidden = true;
    status.textContent = "Reading your label… The first time can take up to a minute.";
    let text;
    try {
      text = await read(file, (progress) => {
        status.textContent = `Reading your label… ${Math.round(progress * 100)}%`;
      });
    } catch {
      openEditor("", "Couldn't read that photo. Check your internet connection and try again, or type the ingredients below.");
      return;
    }
    const list = ingredientsFromLabelText(text ?? "");
    if (list.replace(/[^a-z]/gi, "").length < MIN_LETTERS) {
      openEditor(
        "",
        "Couldn't find the ingredients in that photo. Get close so they fill the picture, keep the label flat, in good light, and in focus. Or type them below.",
      );
      return;
    }
    openEditor(list, "Here's what I read. Compare it with your label, fix any mistakes, then tap Check.");
    textBox.focus();
  });

  editor.addEventListener("submit", (event) => {
    event.preventDefault();
    const ingredients = ingredientsFromText(textBox.value);
    if (ingredients.length === 0) {
      status.textContent = "Type or fix at least one ingredient first.";
      return;
    }
    status.textContent = "";
    onIngredients(ingredients, nameBox.value.trim());
  });
  return reader;
}
