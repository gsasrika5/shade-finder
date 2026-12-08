// "Your top matches": the first few matches in a small card right under the
// photo, so on a phone they show without scrolling past the filters and
// notes. Each row jumps to that match's full card in step 3.
import { splitSwatch } from "./swatch.js?v=515d1ce";

export const TOP_MATCH_COUNT = 3;

// matches: the same list, in the same order, as step 3 shows.
// yourHex: the color read from the photo.
// onPick(product): called when a row is tapped.
export function renderTopMatches(list, matches, yourHex, onPick) {
  list.replaceChildren(
    ...matches.slice(0, TOP_MATCH_COUNT).map((product) => {
      const item = document.createElement("li");
      const row = document.createElement("button");
      row.type = "button";
      row.className = "top-match";
      row.dataset.matchId = product.id;
      const words = document.createElement("span");
      words.className = "top-match-words";
      const name = document.createElement("strong");
      name.textContent = product.name;
      const brand = document.createElement("span");
      brand.textContent = product.brand;
      words.append(name, brand);
      const match = document.createElement("span");
      match.className = "top-match-percent";
      match.textContent = `${product.match}%`;
      row.append(
        splitSwatch(yourHex, product.shadeHex, `Your color next to ${product.name}`, {
          className: "top-match-swatch",
          withLabels: false,
        }),
        words,
        match,
      );
      row.setAttribute("aria-label", `${product.brand} ${product.name}, ${product.match}% match. Show details.`);
      row.addEventListener("click", () => onPick(product));
      item.append(row);
      return item;
    }),
  );
}

// The card's title says which product type and order the rows follow, so
// they never look different from step 3 without a reason.
export function topMatchesHeading(category, sortBy) {
  const type = category === "all" ? "" : `${category} `;
  const order = sortBy === "price" ? " (cheapest first)" : "";
  return `Your top ${type}matches${order}`;
}
