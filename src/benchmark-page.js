// The benchmark page: label real photos, then score the Makeup tab on them.
import { isMiss, missingFromLabel, scorePhoto, searchShades, summarizeRun, TOP_MATCHES } from "./benchmark.js?v=ba21351";
import { colorName, hexToRgb, rgbToHex } from "./color.js?v=ba21351";
import { products } from "./products.js?v=ba21351";
import { readingSize, tappedColor } from "./shade-reading.js?v=ba21351";

const PHOTO_FOLDER = "benchmark/";
const CATEGORIES = ["lipstick", "foundation", "blush"];

const labelStatus = document.getElementById("label-status");
const labelList = document.getElementById("label-list");
const saveLabelsButton = document.getElementById("save-labels-button");
const saveLabelsStatus = document.getElementById("save-labels-status");
const runButton = document.getElementById("run-button");
const runStatus = document.getElementById("run-status");
const runResults = document.getElementById("run-results");
const runScores = document.getElementById("run-scores");
const runCompare = document.getElementById("run-compare");
const saveRunButton = document.getElementById("save-run-button");
const misses = document.getElementById("misses");
const missesEmpty = document.getElementById("misses-empty");

const productsById = new Map(products.map((product) => [product.id, product]));
let labels = [];
let history = [];
let latestSummary = null;

async function fetchJson(path, fallback) {
  const response = await fetch(path, { cache: "no-store" });
  if (response.status === 404) {
    return fallback;
  }
  if (!response.ok) {
    throw new Error(`${path} answered ${response.status}`);
  }
  return response.json();
}

async function saveJson(path, data) {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const { error } = await response.json().catch(() => ({}));
    throw new Error(error ?? `the server answered ${response.status}`);
  }
}

function swatch(hex) {
  const dot = document.createElement("span");
  dot.className = "benchmark-swatch";
  dot.style.background = hex;
  return dot;
}

function productLabel(product) {
  return `${product.brand} ${product.name}`;
}

function shadeLine(hex, text) {
  const line = document.createElement("p");
  line.className = "benchmark-swatch-line";
  line.append(swatch(hex), text);
  return line;
}

// A photo with a dot where it was tapped. onTap, if given, gets the tap as a
// share of the photo's width and height, so it doesn't depend on display size.
function tappablePhoto(label, onTap = null) {
  const area = document.createElement("div");
  area.className = "benchmark-tap-area";
  const image = document.createElement("img");
  image.src = PHOTO_FOLDER + encodeURIComponent(label.file);
  image.alt = `Benchmark photo ${label.file}`;
  const marker = document.createElement("span");
  marker.className = "benchmark-marker";
  const placeMarker = () => {
    marker.hidden = !label.tap;
    if (label.tap) {
      marker.style.left = `${label.tap.x * 100}%`;
      marker.style.top = `${label.tap.y * 100}%`;
    }
  };
  placeMarker();
  area.append(image, marker);
  if (onTap) {
    image.addEventListener("click", (event) => {
      const box = image.getBoundingClientRect();
      label.tap = {
        x: Math.round(((event.clientX - box.left) / box.width) * 1000) / 1000,
        y: Math.round(((event.clientY - box.top) / box.height) * 1000) / 1000,
      };
      placeMarker();
      onTap();
    });
  }
  return area;
}

function labeledField(text, control) {
  const field = document.createElement("label");
  field.append(text, control);
  return field;
}

function labelCard(label) {
  const item = document.createElement("li");
  item.className = "benchmark-photo";
  const title = document.createElement("h3");
  title.textContent = label.file;
  const status = document.createElement("p");
  status.className = "benchmark-status";
  status.setAttribute("role", "status");
  const showStatus = () => {
    const missing = missingFromLabel(label);
    status.classList.toggle("done", missing.length === 0);
    status.textContent = missing.length === 0 ? "✓ Ready to score" : `Still needs ${missing.join(", ")}.`;
  };

  const categorySelect = document.createElement("select");
  categorySelect.append(new Option("Choose…", ""), ...CATEGORIES.map((category) => new Option(category, category)));
  categorySelect.value = label.category ?? "";
  categorySelect.addEventListener("change", () => {
    label.category = categorySelect.value;
    showStatus();
  });

  const chosen = document.createElement("div");
  const showChosen = () => {
    const product = productsById.get(label.productId);
    if (product) {
      chosen.replaceChildren(shadeLine(product.shadeHex, `True shade: ${productLabel(product)}`));
    } else if (label.trueHex) {
      chosen.replaceChildren(shadeLine(label.trueHex, `True shade: ${label.ownName || "your color"} (not in the database)`));
    } else {
      chosen.replaceChildren();
    }
    showStatus();
  };

  const search = document.createElement("input");
  search.type = "search";
  search.placeholder = "e.g. maybelline ruby";
  search.autocomplete = "off";
  const choices = document.createElement("ul");
  choices.className = "benchmark-choices";
  search.addEventListener("input", () => {
    const found = searchShades(search.value, products);
    choices.replaceChildren(
      ...found.map((product) => {
        const choice = document.createElement("li");
        const button = document.createElement("button");
        button.type = "button";
        button.className = "secondary";
        button.append(swatch(product.shadeHex), `${productLabel(product)} (${product.category})`);
        button.addEventListener("click", () => {
          label.productId = product.id;
          label.trueHex = product.shadeHex;
          label.ownName = "";
          if (!label.category && CATEGORIES.includes(product.category)) {
            label.category = product.category;
            categorySelect.value = product.category;
          }
          search.value = "";
          choices.replaceChildren();
          showChosen();
        });
        choice.append(button);
        return choice;
      }),
    );
    if (search.value.trim() && found.length === 0) {
      const none = document.createElement("li");
      none.className = "hint";
      none.textContent = "No shades match. Try fewer words, or use “Not in the database” below.";
      choices.append(none);
    }
  });

  const notListed = document.createElement("details");
  const notListedSummary = document.createElement("summary");
  notListedSummary.textContent = "Not in the database?";
  const ownName = document.createElement("input");
  ownName.maxLength = 120;
  ownName.placeholder = "e.g. Rare Beauty Soft Pinch Blush, Hope";
  ownName.value = label.ownName ?? "";
  const ownColor = document.createElement("input");
  ownColor.type = "color";
  ownColor.value = label.productId ? "#c0506a" : (label.trueHex ?? "#c0506a");
  const useOwn = document.createElement("button");
  useOwn.type = "button";
  useOwn.className = "secondary";
  useOwn.textContent = "Use this color as the true shade";
  useOwn.addEventListener("click", () => {
    label.productId = null;
    label.trueHex = ownColor.value;
    label.ownName = ownName.value.trim();
    showChosen();
  });
  const ownHint = document.createElement("p");
  ownHint.className = "hint";
  ownHint.textContent =
    "Open the shade's swatch on the brand's website, click the color box, and use the color picker's eyedropper on the swatch.";
  notListed.append(
    notListedSummary,
    labeledField("Product and shade name", ownName),
    labeledField("True color ", ownColor),
    ownHint,
    useOwn,
  );

  const note = document.createElement("input");
  note.maxLength = 120;
  note.placeholder = "e.g. dim room, shiny case";
  note.value = label.note ?? "";
  note.addEventListener("input", () => {
    label.note = note.value.trim();
  });

  item.append(
    title,
    tappablePhoto(label, showStatus),
    labeledField("Product type ", categorySelect),
    labeledField("Find the true shade in the database ", search),
    choices,
    chosen,
    notListed,
    labeledField("What makes this photo easy or hard (optional) ", note),
    status,
  );
  showChosen();
  return item;
}

async function loadLabels() {
  try {
    const [{ photos, unreadable }, saved] = await Promise.all([
      fetchJson("benchmark/photos.json", null).then((list) => {
        if (list === null) {
          throw new Error("start the app with python3 serve.py to use the benchmark");
        }
        return list;
      }),
      fetchJson("benchmark/labels.json", { photos: [] }),
      fetchJson("benchmark/history.json", []).then((runs) => {
        history = Array.isArray(runs) ? runs : [];
      }),
    ]);
    const savedByFile = new Map((saved.photos ?? []).map((label) => [label.file, label]));
    labels = photos.map((file) => savedByFile.get(file) ?? { file });
    labelList.replaceChildren(...labels.map(labelCard));
    saveLabelsButton.hidden = labels.length === 0;
    const notes = [];
    notes.push(
      labels.length === 0
        ? "No photos yet. Put JPG or PNG photos in the project's benchmark/ folder, then reload."
        : `${labels.length} photos.`,
    );
    if (unreadable.length > 0) {
      notes.push(`Skipped ${unreadable.join(", ")}: browsers can't open these. Ask Claude to convert them to JPG.`);
    }
    labelStatus.textContent = notes.join(" ");
  } catch (error) {
    labelStatus.textContent = `Couldn't load the photos: ${error.message}.`;
  }
}

saveLabelsButton.addEventListener("click", async () => {
  saveLabelsStatus.textContent = "Saving…";
  try {
    await saveJson("benchmark/labels.json", { photos: labels });
    const ready = labels.filter((label) => missingFromLabel(label).length === 0).length;
    saveLabelsStatus.textContent = `Saved ✓ ${ready} of ${labels.length} photos are ready to score.`;
  } catch (error) {
    saveLabelsStatus.textContent = `Couldn't save: ${error.message}.`;
  }
});

function loadPhoto(file) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`couldn't open ${file}`));
    image.src = PHOTO_FOLDER + encodeURIComponent(file);
  });
}

// Reads the color at the labeled tap the same way the Makeup tab does.
async function readLabeledColor(label) {
  const image = await loadPhoto(label.file);
  const size = readingSize(image.naturalWidth, image.naturalHeight);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.drawImage(image, 0, 0, size.width, size.height);
  const x = Math.min(size.width - 1, Math.floor(label.tap.x * size.width));
  const y = Math.min(size.height - 1, Math.floor(label.tap.y * size.height));
  return tappedColor(context.getImageData(0, 0, size.width, size.height), x, y);
}

function scoreLine(label, value, total) {
  const line = document.createElement("li");
  const number = document.createElement("strong");
  number.textContent = total === undefined ? value : `${value} of ${total}`;
  line.append(number, ` ${label}`);
  return line;
}

function showScores(summary) {
  const lines = [];
  if (summary.inDatabase > 0) {
    lines.push(scoreLine(`right shade in the top ${TOP_MATCHES} (photos whose shade is in the database)`, summary.rightShadeInTop, summary.inDatabase));
    lines.push(scoreLine(`right product, any shade, in the top ${TOP_MATCHES}`, summary.rightProductInTop, summary.inDatabase));
  }
  lines.push(scoreLine("closest match looks like the true shade (all photos)", summary.topMatchLooksRight, summary.photos));
  lines.push(scoreLine("closest match is the right product type", summary.rightType, summary.photos));
  lines.push(scoreLine("average color reading error (under 2 is barely noticeable, 10+ clearly different)", summary.averageReadError));
  runScores.replaceChildren(...lines);

  const last = history.at(-1);
  runCompare.textContent = last
    ? `Last saved run (${last.date}): right shade ${last.rightShadeInTop} of ${last.inDatabase}, looks right ${last.topMatchLooksRight} of ${last.photos}, reading error ${last.averageReadError}.`
    : "No saved runs yet. Save this one to compare future runs against it.";
}

function missCard(label, result) {
  const item = document.createElement("li");
  item.className = "benchmark-photo";
  const title = document.createElement("h4");
  title.textContent = label.note ? `${label.file} (${label.note})` : label.file;
  const trueProduct = productsById.get(label.productId);
  const trueText = trueProduct ? productLabel(trueProduct) : `${label.ownName || "your color"} (not in the database)`;
  const picked = rgbToHex(result.pickedRgb);
  const details = [
    shadeLine(label.trueHex, `True shade: ${trueText}`),
    shadeLine(picked, `Color the app read: ${colorName(result.pickedRgb)}, off by ${Math.round(result.readError)}`),
  ];
  if (result.topMatches.length === 0) {
    details.push(shadeLine("transparent", "The app found no close matches."));
  }
  result.topMatches.forEach((match, index) => {
    details.push(shadeLine(match.shadeHex, `App's #${index + 1}: ${productLabel(match)} (${match.category}, ${match.match}%)`));
  });
  const rank = document.createElement("p");
  rank.className = "hint";
  rank.textContent = result.inDatabase
    ? `The true shade ranked #${result.trueShadeRank} of ${products.length} shades.`
    : "Scored on whether the closest match looks like the true color.";
  item.append(title, tappablePhoto(label), ...details, rank);
  return item;
}

runButton.addEventListener("click", async () => {
  const ready = labels.filter((label) => missingFromLabel(label).length === 0);
  if (ready.length === 0) {
    runStatus.textContent = "No photos are fully labeled yet. Label at least one below, then run.";
    runResults.hidden = true;
    return;
  }
  runButton.disabled = true;
  runStatus.textContent = `Scoring ${ready.length} photos…`;
  try {
    const scored = [];
    for (const label of ready) {
      scored.push([label, scorePhoto(label, await readLabeledColor(label), products)]);
    }
    latestSummary = summarizeRun(scored.map(([, result]) => result));
    showScores(latestSummary);
    const missed = scored.filter(([, result]) => isMiss(result));
    misses.replaceChildren(...missed.map(([label, result]) => missCard(label, result)));
    missesEmpty.hidden = missed.length > 0;
    saveRunButton.disabled = false;
    saveRunButton.textContent = "Save this run to the history";
    runResults.hidden = false;
    const skipped = labels.length - ready.length;
    runStatus.textContent = `Scored ${ready.length} photos${skipped > 0 ? `; skipped ${skipped} not fully labeled` : ""}.`;
  } catch (error) {
    runStatus.textContent = `The run stopped: ${error.message}.`;
  } finally {
    runButton.disabled = false;
  }
});

saveRunButton.addEventListener("click", async () => {
  const now = new Date();
  const twoDigits = (number) => String(number).padStart(2, "0");
  const date = `${now.getFullYear()}-${twoDigits(now.getMonth() + 1)}-${twoDigits(now.getDate())} ${twoDigits(now.getHours())}:${twoDigits(now.getMinutes())}`;
  const run = { date, ...latestSummary };
  try {
    await saveJson("benchmark/history.json", [...history, run]);
    history.push(run);
    saveRunButton.disabled = true;
    saveRunButton.textContent = "Saved ✓";
  } catch (error) {
    runStatus.textContent = `Couldn't save the run: ${error.message}.`;
  }
});

loadLabels();
