// "Your skincare match" on the Analysis tab: the user's skin type and
// concerns turn into key ingredients to look for (suited ones first, with a
// caution where an ingredient can be hard on that skin type) and real
// products from Open Beauty Facts that contain them, ordered for the skin
// type. Saved on this device. General guidance, not medical advice.
import { isSameProduct, searchByIngredientTags } from "./online-lookup.js?v=d05706c";
import { isFaceSkincare, keyActives } from "./similar-products.js?v=d05706c";

const SKINCARE_PROFILE_STORAGE = "shadeFinder.skincareProfile";
const MAX_INGREDIENTS = 5; // more only when a picked concern would have none
const MAX_PRODUCTS = 6;
const INGREDIENTS_TO_SEARCH = 3;

export const SKIN_TYPES = [
  { id: "oily", label: "Oily" },
  { id: "dry", label: "Dry" },
  { id: "combination", label: "Combination" },
  { id: "normal", label: "Normal" },
  { id: "sensitive", label: "Sensitive" },
];

export const CONCERNS = [
  { id: "acne", label: "Breakouts" },
  { id: "dryness", label: "Dryness" },
  { id: "dark-spots", label: "Dark spots" },
  { id: "redness", label: "Redness" },
  { id: "fine-lines", label: "Fine lines" },
  { id: "oil", label: "Oiliness & pores" },
  { id: "dullness", label: "Dullness" },
];

// Where each piece of advice comes from. Every reason, "good fit", and
// caution below says only what one of these pages says (checked 2026-12-03).
const AAD = "American Academy of Dermatology";
const CLEVELAND = "Cleveland Clinic";
const SOURCES = {
  acne: { name: `${AAD}: Acne diagnosis and treatment`, url: "https://www.aad.org/public/diseases/acne/derm-treat/treat" },
  adultAcne: { name: `${AAD}: Adult acne treatment`, url: "https://www.aad.org/public/diseases/acne/diy/adult-acne-treatment" },
  darkSpots: {
    name: `${AAD}: How to fade dark spots`,
    url: "https://www.aad.org/public/everyday-care/skin-care-secrets/routine/fade-dark-spots",
  },
  drySkin: { name: `${AAD}: Dry skin treatment`, url: "https://www.aad.org/public/diseases/a-z/dry-skin-treatment" },
  dryTips: {
    name: `${AAD}: Tips for relieving dry skin`,
    url: "https://www.aad.org/public/everyday-care/skin-care-basics/dry/dermatologists-tips-relieve-dry-skin",
  },
  winterSkin: {
    name: `${AAD}: Winter skin survival kit`,
    url: "https://www.aad.org/public/everyday-care/skin-care-basics/care/winter-skin-survival-kit",
  },
  retinoid: {
    name: `${AAD}: Retinoid or retinol?`,
    url: "https://www.aad.org/public/everyday-care/skin-care-secrets/anti-aging/retinoid-retinol",
  },
  skinIn20s: {
    name: `${AAD}: Skin care in your 20s`,
    url: "https://www.aad.org/public/everyday-care/skin-care-basics/care/skin-care-in-your-20s",
  },
  rednessProne: { name: `${AAD}: Rosacea skin care tips`, url: "https://www.aad.org/public/diseases/rosacea/triggers/tips" },
  oilySkin: { name: `${AAD}: How to control oily skin`, url: "https://www.aad.org/public/everyday-care/skin-care-basics/dry/oily-skin" },
  niacinamide: { name: `${CLEVELAND}: Niacinamide`, url: "https://health.clevelandclinic.org/niacinamide" },
  squalane: { name: `${CLEVELAND}: Squalane`, url: "https://health.clevelandclinic.org/squalane" },
  glycolicAcid: { name: `${CLEVELAND}: Glycolic acid`, url: "https://health.clevelandclinic.org/glycolic-acid" },
  facialAcids: { name: `${CLEVELAND}: Guide to facial acids`, url: "https://health.clevelandclinic.org/guide-to-facial-acids" },
  vitaminC: { name: `${CLEVELAND}: Vitamin C serum`, url: "https://health.clevelandclinic.org/vitamin-c-serum" },
  salicylicAcid: {
    name: `${CLEVELAND}: Salicylic acid side effects`,
    url: "https://my.clevelandclinic.org/health/drugs/20341-salicylic-acid-topical-gel-cream-lotion-solution",
  },
  panthenol: {
    name: "Dexpanthenol in wound healing (review, Dermatology and Therapy, 2020)",
    url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC7407203/",
  },
};

// Each ingredient: the name used on the Skincare tab (so keyActives finds it
// in real products), the tag Open Beauty Facts searches by (null when it has
// too few products to be worth searching), why it helps, the skin types its
// sources say it especially suits, where that comes from, and cautions for
// skin types it can be hard on, each with its own source.
const INGREDIENTS = {
  "Salicylic acid": {
    tag: "en:salicylic-acid",
    why: "Opens clogged pores and exfoliates, which helps with whiteheads, blackheads, and pimples. Can also help reduce oiliness.",
    suits: ["oily", "combination"],
    sources: [SOURCES.acne, SOURCES.oilySkin],
    cautions: {
      dry: { text: "Can cause dryness and irritation. Use it less often if your skin gets irritated.", source: SOURCES.salicylicAcid },
      sensitive: { text: "Can cause irritation and redness. Use it less often if your skin gets irritated.", source: SOURCES.salicylicAcid },
    },
  },
  "Benzoyl peroxide": {
    tag: null,
    why: "Especially good for mild pimples.",
    suits: [],
    sources: [SOURCES.adultAcne],
    cautions: {
      dry: { text: "Can cause dry, irritated skin or burning. Start with a 2.5% product.", source: SOURCES.adultAcne },
      sensitive: { text: "Can cause dry, irritated skin or burning. Start with a 2.5% product.", source: SOURCES.adultAcne },
    },
  },
  "Azelaic acid": {
    tag: "en:azelaic-acid",
    why: "Treats breakouts, reduces redness, and fades the dark spots acne can leave.",
    suits: ["sensitive"],
    sources: [SOURCES.acne, SOURCES.facialAcids],
    cautions: {},
  },
  Niacinamide: {
    tag: "en:niacinamide",
    why: "May help control oil and calm redness, and can brighten uneven skin tone.",
    suits: ["oily", "combination", "sensitive"],
    sources: [SOURCES.niacinamide],
    cautions: {},
  },
  Retinol: {
    tag: "en:retinol",
    why: "Speeds up skin renewal, softening fine lines and fading dark spots.",
    suits: [],
    sources: [SOURCES.retinoid, SOURCES.darkSpots],
    cautions: {
      dry: { text: "Dermatologists say dry skin probably isn't a good fit for retinoids.", source: SOURCES.retinoid },
      sensitive: { text: "Skin with allergies, a lot of redness, or inflammation is probably not a good fit.", source: SOURCES.retinoid },
    },
  },
  "Vitamin C": {
    tag: "en:ascorbic-acid",
    why: "An antioxidant that can reduce signs of aging and dark spots.",
    suits: [],
    sources: [SOURCES.skinIn20s, SOURCES.vitaminC],
    cautions: {
      sensitive: { text: "Start with a low concentration. It can cause dryness, itching, or redness.", source: SOURCES.vitaminC },
    },
  },
  "Glycolic acid": {
    tag: "en:glycolic-acid",
    why: "Exfoliates for brighter, more even skin and softer fine lines. Can also help reduce oiliness.",
    suits: ["oily"],
    sources: [SOURCES.glycolicAcid, SOURCES.oilySkin],
    cautions: {
      dry: { text: "Can irritate dry skin. Lactic acid is a gentler choice.", source: SOURCES.glycolicAcid },
      sensitive: { text: "Can irritate sensitive skin. Lactic acid is a gentler choice.", source: SOURCES.glycolicAcid },
    },
  },
  "Lactic acid": {
    tag: "en:lactic-acid",
    why: "One of the gentler acids: it exfoliates rough texture and also moisturizes.",
    suits: ["dry"],
    sources: [SOURCES.facialAcids, SOURCES.drySkin],
    cautions: {
      sensitive: { text: "Gentler than most acids, but it can still irritate skin prone to redness.", source: SOURCES.rednessProne },
    },
  },
  "Hyaluronic acid": {
    tag: "en:sodium-hyaluronate",
    why: "A moisturizing ingredient that holds up to 1,000 times its weight in water.",
    suits: ["dry"],
    sources: [SOURCES.winterSkin],
    cautions: {},
  },
  Ceramides: {
    tag: "en:ceramide-np",
    why: "Help hydrate dry skin and restore its outer layer.",
    suits: ["dry"],
    sources: [SOURCES.drySkin],
    cautions: {},
  },
  Squalane: {
    tag: "en:squalane",
    why: "An oil that boosts hydration without clogging pores, and may help reduce redness.",
    suits: ["dry"],
    sources: [SOURCES.squalane],
    cautions: {},
  },
  Urea: {
    tag: "en:urea",
    why: "Helps hydrate dry skin and restore its outer layer.",
    suits: ["dry"],
    sources: [SOURCES.drySkin],
    cautions: {
      sensitive: { text: "Dermatologists list it among ingredients that can irritate skin prone to redness.", source: SOURCES.rednessProne },
    },
  },
  Panthenol: {
    tag: "en:panthenol",
    why: "Moisturizes, strengthens the skin barrier, and calms inflammation.",
    suits: ["dry"],
    sources: [SOURCES.panthenol],
    cautions: {},
  },
  "Zinc oxide": {
    tag: "en:zinc-oxide",
    why: "A mineral sunscreen. Sunscreen every day helps prevent new dark spots and clear existing ones.",
    suits: ["sensitive"],
    sources: [SOURCES.darkSpots, SOURCES.retinoid],
    cautions: {},
  },
};

// The ingredients for each concern, best known first.
const CONCERN_INGREDIENTS = {
  acne: ["Salicylic acid", "Benzoyl peroxide", "Azelaic acid", "Niacinamide"],
  dryness: ["Hyaluronic acid", "Ceramides", "Urea", "Squalane"],
  "dark-spots": ["Vitamin C", "Azelaic acid", "Niacinamide", "Zinc oxide"],
  redness: ["Azelaic acid", "Niacinamide", "Panthenol", "Squalane"],
  "fine-lines": ["Retinol", "Glycolic acid", "Vitamin C"],
  oil: ["Niacinamide", "Salicylic acid", "Glycolic acid"],
  dullness: ["Glycolic acid", "Lactic acid", "Vitamin C"],
};

// How products are ordered for a skin type: ones that pass the check first,
// labeled. Dermatologists suggest fragrance-free products for sensitive
// skin, oil-free ones for oily skin, and no alcohol for dry skin.
const HEAVY_OILS = /shea butter|butyrospermum|mineral oil|paraffinum liquidum|petrolatum|cocos nucifera|coconut oil/i;
const SKIN_TYPE_PRODUCT_CHECKS = {
  sensitive: {
    label: "Fragrance-free",
    phrase: { one: "is fragrance-free", many: "are fragrance-free" },
    avoid: /\bfragrance\b|\bparfum\b|\baroma\b/i,
    source: SOURCES.rednessProne,
  },
  oily: { label: "No heavy oils or butters", phrase: { one: "has no heavy oils or butters", many: "have no heavy oils or butters" }, avoid: HEAVY_OILS, source: SOURCES.oilySkin },
  combination: { label: "No heavy oils or butters", phrase: { one: "has no heavy oils or butters", many: "have no heavy oils or butters" }, avoid: HEAVY_OILS, source: SOURCES.oilySkin },
  dry: { label: "No drying alcohol", phrase: { one: "has no drying alcohol", many: "have no drying alcohol" }, avoid: /^alcohol( denat\.?)?$|^sd alcohol/i, source: SOURCES.dryTips },
};

// How products are ordered for this skin type, or null when they aren't:
// { label } for a card ("Fragrance-free"), { phrase } to finish "The 3
// marked ✨ …" (phrase.many, "are fragrance-free") or "The one marked ✨ …"
// (phrase.one, "is fragrance-free"), and its source.
export function productCheckFor(skinType) {
  const check = SKIN_TYPE_PRODUCT_CHECKS[skinType];
  return check ? { label: check.label, phrase: check.phrase, source: check.source } : null;
}

// The concerns' ingredients, each once: [{ name, tag, why, sources,
// forConcerns, fit, note, noteSource }]. fit is "suits" when it suits the
// skin type, "caution" when it can be hard on it (note says why, from
// noteSource), or null. Cautions come last; before
// them, ones that help more of the concerns, then ones that suit the skin
// type. Five at most, plus the best one for any concern those five miss, so
// every concern picked gets at least one.
export function recommendIngredients(skinType, concerns) {
  const found = [];
  for (const concern of CONCERNS.filter(({ id }) => concerns.includes(id))) {
    for (const name of CONCERN_INGREDIENTS[concern.id]) {
      const already = found.find((ingredient) => ingredient.name === name);
      if (already) {
        already.forConcerns.push(concern.label);
        continue;
      }
      const { tag, why, suits, sources, cautions } = INGREDIENTS[name];
      const caution = cautions[skinType] ?? null;
      const fit = caution ? "caution" : suits.includes(skinType) ? "suits" : null;
      found.push({
        name,
        tag,
        why,
        sources,
        forConcerns: [concern.label],
        fit,
        note: caution?.text ?? null,
        noteSource: caution?.source ?? null,
        order: found.length,
      });
    }
  }
  const isCaution = (ingredient) => Number(ingredient.fit === "caution");
  const suits = (ingredient) => Number(ingredient.fit === "suits");
  found.sort(
    (a, b) =>
      isCaution(a) - isCaution(b) ||
      b.forConcerns.length - a.forConcerns.length ||
      suits(b) - suits(a) ||
      a.order - b.order,
  );
  const picked = found.slice(0, MAX_INGREDIENTS);
  for (const ingredient of found.slice(MAX_INGREDIENTS)) {
    const covered = (concern) => picked.some((other) => other.forConcerns.includes(concern));
    if (ingredient.forConcerns.some((concern) => !covered(concern))) {
      picked.push(ingredient);
    }
  }
  return picked.map(({ order, ...ingredient }) => ingredient);
}

// Whether a product passes the skin type's check, or null when the skin type
// has none.
function skinTypeFit(skinType, product) {
  const check = SKIN_TYPE_PRODUCT_CHECKS[skinType];
  if (!check) {
    return null;
  }
  return product.ingredients.some((ingredient) => check.avoid.test(ingredient.trim())) ? null : check.label;
}

// Returns { ingredients, products }: the recommended ingredients, and up to
// six real face skincare products containing them, each with helps (the
// recommended ingredients it has) and skinTypeFit (a label, or null). Searches
// for the top three searchable ingredients, leaving cautions until last.
// Products that pass the skin type's check come first, then ones with more
// of the ingredients. search can be swapped in tests. Throws if the
// database can't be reached.
export async function findSkincareForYou(skinType, concerns, search = searchByIngredientTags) {
  const ingredients = recommendIngredients(skinType, concerns);
  const names = ingredients.map(({ name }) => name);
  const tags = ingredients.filter(({ tag }) => tag !== null).slice(0, INGREDIENTS_TO_SEARCH).map(({ tag }) => tag);
  const found = [];
  for (const tag of tags) {
    for (const candidate of await search([tag])) {
      if (!isFaceSkincare(candidate.name) || found.some((other) => isSameProduct(other, candidate))) {
        continue;
      }
      const helps = keyActives(candidate.ingredients)
        .map(({ name }) => name)
        .filter((name) => names.includes(name));
      if (helps.length > 0) {
        found.push({ ...candidate, helps, skinTypeFit: skinTypeFit(skinType, candidate) });
      }
    }
  }
  const fits = (product) => Number(product.skinTypeFit !== null);
  found.sort((a, b) => fits(b) - fits(a) || b.helps.length - a.helps.length);
  return { ingredients, products: found.slice(0, MAX_PRODUCTS) };
}

// Browser storage can be blocked; the finder then starts empty and just
// doesn't remember. Only known skin types and concerns load.
export function loadSkincareProfile() {
  try {
    const saved = JSON.parse(localStorage.getItem(SKINCARE_PROFILE_STORAGE) ?? "null");
    return {
      skinType: SKIN_TYPES.some(({ id }) => id === saved?.skinType) ? saved.skinType : null,
      concerns: Array.isArray(saved?.concerns) ? CONCERNS.map(({ id }) => id).filter((id) => saved.concerns.includes(id)) : [],
    };
  } catch {
    return { skinType: null, concerns: [] };
  }
}

export function saveSkincareProfile(profile) {
  try {
    localStorage.setItem(SKINCARE_PROFILE_STORAGE, JSON.stringify(profile));
  } catch {
    // Not remembered, but it still works for this visit.
  }
}
