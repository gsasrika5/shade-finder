// "Today's price" links: each searches for the exact product and shade, since
// the database's prices are from 2018. Many 2018 products are discontinued:
// a store then shows similar products, while Google Shopping searches many
// stores and resellers at once, so it's listed first.

const STORES = [
  { store: "Google Shopping", url: "https://www.google.com/search", param: "q", extra: { udm: "28" } },
  { store: "Ulta", url: "https://www.ulta.com/search", param: "search" },
  { store: "Target", url: "https://www.target.com/s", param: "searchTerm" },
  { store: "Amazon", url: "https://www.amazon.com/s", param: "k" },
];

export const DISCONTINUED_HINT = "Not finding it? It may be discontinued; stores then show similar products.";

// The brand, product, and shade as one search, without extra spaces.
export function shopQuery(product) {
  return [product.brand, product.productName, product.shade]
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

export function shopLinks(product) {
  const query = shopQuery(product);
  return STORES.map(({ store, url, param, extra = {} }) => ({
    store,
    url: `${url}?${new URLSearchParams({ [param]: query, ...extra })}`,
  }));
}

// The "🛒 Today's price: Google Shopping · Ulta · Target · Amazon" line on a
// product card, with the hint for discontinued products under it.
export function shopLinksLine(product) {
  const block = document.createElement("div");
  block.className = "shop-links";
  const line = document.createElement("p");
  line.append("🛒 Today's price: ");
  shopLinks(product).forEach(({ store, url }, index) => {
    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = store;
    link.setAttribute("aria-label", `Search ${store} for ${shopQuery(product)} (opens in a new tab)`);
    line.append(index === 0 ? "" : " · ", link);
  });
  const hint = document.createElement("p");
  hint.className = "shop-hint";
  hint.textContent = DISCONTINUED_HINT;
  block.append(line, hint);
  return block;
}
