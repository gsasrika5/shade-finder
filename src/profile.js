// The user's own details on this device: their name for the menu's greeting,
// and a way to forget everything Shade Atelier has saved.
const NAME_STORAGE = "shadeFinder.profileName";
const APP_STORAGE_PREFIX = "shadeFinder.";
export const MAX_NAME_LENGTH = 30;

// Trims spaces and shortens it, so a long paste can't stretch the menu.
export function cleanName(text) {
  return String(text ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_NAME_LENGTH);
}

export function loadProfileName() {
  try {
    return cleanName(localStorage.getItem(NAME_STORAGE));
  } catch {
    return "";
  }
}

export function saveProfileName(name) {
  try {
    if (name === "") {
      localStorage.removeItem(NAME_STORAGE);
    } else {
      localStorage.setItem(NAME_STORAGE, name);
    }
  } catch {
    // Not remembered, but the greeting still shows for this visit.
  }
}

// Removes every item Shade Atelier saved in this storage, and nothing else
// (other pages on the same website keep theirs). Returns how many were removed.
export function forgetEverything(storage) {
  const keys = [];
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (key?.startsWith(APP_STORAGE_PREFIX)) {
      keys.push(key);
    }
  }
  keys.forEach((key) => storage.removeItem(key));
  return keys.length;
}
