// The "My ingredients to avoid" page: one section for makeup and one for
// skincare, each with the user's own ingredients and the kinds of flags they
// care about.
import { describeAvoidList, loadAvoidList, MAKEUP_GROUPS, makeupPart, saveAvoidList, validateCustom } from "./avoid-list.js?v=d05706c";
import { skincareFlagGroups } from "./ingredient-flags.js?v=d05706c";

let avoidList = loadAvoidList();

// Each section's element ids start with its prefix, and it reads and writes
// its own part of the list.
const sections = [
  {
    prefix: "makeup-",
    groups: MAKEUP_GROUPS.map((id) => skincareFlagGroups.find((group) => group.id === id)),
    get: () => makeupPart(avoidList),
    set: (part) => ({ ...avoidList, makeup: part }),
  },
  {
    prefix: "",
    groups: skincareFlagGroups,
    get: () => ({ okGroups: avoidList.okGroups, custom: avoidList.custom }),
    set: (part) => ({ ...avoidList, ...part }),
  },
];

function update(changedList) {
  avoidList = changedList;
  saveAvoidList(avoidList);
  render();
}

function element(section, name) {
  return document.getElementById(`${section.prefix}avoid-${name}`);
}

function customItem(section, entry) {
  const item = document.createElement("li");
  const name = document.createElement("span");
  name.textContent = `⛔ ${entry}`;
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "secondary avoid-remove";
  remove.textContent = "Remove";
  remove.setAttribute("aria-label", `Remove ${entry}`);
  remove.addEventListener("click", () => {
    const part = section.get();
    update(section.set({ ...part, custom: part.custom.filter((other) => other !== entry) }));
    element(section, "problem").textContent = `Removed ${entry}.`;
  });
  item.append(name, remove);
  return item;
}

function groupCheckbox(section, group) {
  const label = document.createElement("label");
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.value = group.id;
  checkbox.checked = !section.get().okGroups.includes(group.id);
  checkbox.addEventListener("change", () => {
    const part = section.get();
    const okGroups = checkbox.checked ? part.okGroups.filter((id) => id !== group.id) : [...part.okGroups, group.id];
    update(section.set({ ...part, okGroups }));
  });
  label.append(checkbox, ` ${group.label}`);
  return label;
}

function render() {
  for (const section of sections) {
    const part = section.get();
    element(section, "summary").textContent = describeAvoidList(part);
    element(section, "custom-empty").hidden = part.custom.length > 0;
    element(section, "custom-list").replaceChildren(...part.custom.map((entry) => customItem(section, entry)));
    element(section, "group-list").replaceChildren(...section.groups.map((group) => groupCheckbox(section, group)));
  }
}

for (const section of sections) {
  const input = element(section, "input");
  const problemText = element(section, "problem");
  element(section, "form").addEventListener("submit", (event) => {
    event.preventDefault();
    const part = section.get();
    const { entry, problem } = validateCustom(input.value, part);
    if (problem) {
      problemText.textContent = problem;
      return;
    }
    update(section.set({ ...part, custom: [...part.custom, entry] }));
    input.value = "";
    problemText.textContent = `Added ${entry}. Products with it are marked ⛔.`;
  });
  input.addEventListener("input", () => {
    problemText.textContent = "";
  });
}

render();
