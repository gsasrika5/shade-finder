// "Your routine" on My products: the saved skincare sorted into morning and
// night steps, with warnings for combinations dermatologists caution about.
// Each placement and warning says only what its source says (checked
// 2026-12-03). Products marked "irritated my skin" are left out.
import { keyActives, productType } from "./similar-products.js?v=ba21351";

const SOURCES = {
  order: { name: "Cleveland Clinic: How to order your skin care routine", url: "https://health.clevelandclinic.org/proper-skin-care-product-order" },
  vitaminC: {
    name: "American Academy of Dermatology: Skin care in your 20s",
    url: "https://www.aad.org/public/everyday-care/skin-care-basics/care/skin-care-in-your-20s",
  },
  glycolicAcid: { name: "Cleveland Clinic: Glycolic acid", url: "https://health.clevelandclinic.org/glycolic-acid" },
  retinol: { name: "Cleveland Clinic: Retinol", url: "https://my.clevelandclinic.org/health/treatments/23293-retinol" },
};

// Steps in the order they go on: cleanser first, then lightest to heaviest,
// sunscreen last in the morning.
const STEPS = ["cleanser", "toner", "treatment", "eye cream", "moisturizer", "sunscreen"];

// Where a product goes ("morning", "night", "both", or null when the app
// can't tell), which step, and why when an ingredient decides it. Ingredients
// that decide the time come before the kind of product, so a retinol cream is
// night only.
export function placeProduct(product) {
  const actives = keyActives(product.ingredients).map(({ name }) => name);
  const type = productType(product.name);
  if (type === "sunscreen") {
    return { when: "morning", step: "sunscreen", reason: { text: "Sunscreen goes on last, every morning.", source: SOURCES.order } };
  }
  const stepFor = (fallback) => (["cleanser", "toner", "eye cream", "moisturizer"].includes(type) ? type : fallback);
  if (actives.includes("Retinol")) {
    return {
      when: "night",
      step: stepFor("treatment"),
      reason: { text: "Night only: it has retinol, which sunlight can deactivate and make irritating.", source: SOURCES.order },
    };
  }
  if (actives.includes("Glycolic acid")) {
    return {
      when: "night",
      step: stepFor("treatment"),
      reason: { text: "Night: it has glycolic acid, which dermatologists say to use at night.", source: SOURCES.glycolicAcid },
    };
  }
  if (actives.includes("Vitamin C")) {
    return {
      when: "morning",
      step: stepFor("treatment"),
      reason: { text: "Morning: it has vitamin C, best after washing and before sunscreen.", source: SOURCES.vitaminC },
    };
  }
  if (["cleanser", "toner", "eye cream", "moisturizer"].includes(type)) {
    return { when: "both", step: type, reason: null };
  }
  if (type === "serum") {
    return { when: "morning", step: "treatment", reason: { text: "Morning: serums go on after cleanser.", source: SOURCES.order } };
  }
  return { when: null, step: null, reason: null };
}

// Returns { morning, night, unsorted, leftOut, warnings }. morning and night
// are [{ product, step, reason }] in step order; unsorted are products whose
// kind can't be told from their name (masks too, since they aren't daily);
// leftOut are ones marked as irritating; warnings are [{ text, source }].
export function buildRoutine(products) {
  const morning = [];
  const night = [];
  const unsorted = [];
  const leftOut = [];
  for (const product of products) {
    if (product.reaction === "irritated") {
      leftOut.push(product);
      continue;
    }
    const { when, step, reason } = placeProduct(product);
    if (when === null) {
      unsorted.push(product);
      continue;
    }
    if (when === "morning" || when === "both") {
      morning.push({ product, step, reason });
    }
    if (when === "night" || when === "both") {
      night.push({ product, step, reason });
    }
  }
  const byStep = (a, b) => STEPS.indexOf(a.step) - STEPS.indexOf(b.step);
  morning.sort(byStep);
  night.sort(byStep);

  const has = (entries, active) => entries.some(({ product }) => keyActives(product.ingredients).some(({ name }) => name === active));
  const warnings = [];
  if (has(night, "Retinol") && has(night, "Glycolic acid")) {
    warnings.push({
      text: "Retinol and glycolic acid can both irritate your skin. Dermatologists suggest alternating nights, or using the glycolic acid in the morning instead.",
      source: SOURCES.retinol,
    });
  }
  if ((has(night, "Retinol") || has(night, "Glycolic acid")) && !morning.some(({ step }) => step === "sunscreen")) {
    warnings.push({
      text: "Retinol and glycolic acid make your skin more sensitive to the sun, and your morning has no sunscreen. Add a broad-spectrum SPF 30 or higher.",
      source: SOURCES.glycolicAcid,
    });
  }
  return { morning, night, unsorted, leftOut, warnings };
}
