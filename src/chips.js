// Tap-to-pick buttons ("chips") for choices like skin tone or looks, used
// on Analysis and in the first-visit setup.

// A tap-to-pick button that shows whether it's picked.
export function chip(label, picked, onToggle, swatchHex = null) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = picked ? "chip picked" : "chip";
  button.setAttribute("aria-pressed", String(picked));
  if (swatchHex) {
    const dot = document.createElement("span");
    dot.className = "chip-swatch";
    dot.style.background = swatchHex;
    dot.setAttribute("aria-hidden", "true");
    button.append(dot);
  }
  button.append(label);
  button.addEventListener("click", onToggle);
  return button;
}
