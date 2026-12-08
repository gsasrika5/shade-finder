// The real makeup the Makeup tab matches against: one entry per shade, so a
// photo can match a single shade of a product line.
import { realMakeup } from "./real-makeup.js?v=e3ad77a";

export const products = realMakeup.flatMap((line) =>
  line.shades.map(([shade, shadeHex]) => ({
    id: `${line.id}-${shadeHex.slice(1)}`,
    lineId: line.id,
    category: line.category,
    brand: line.brand,
    productName: line.product,
    shade,
    name: shade ? `${line.product} · ${shade}` : line.product,
    shadeHex,
    price: line.price,
    currency: line.currency,
    imageUrl: line.image,
    crueltyFree: line.crueltyFree,
    vegan: line.vegan,
    source: line.source,
  })),
);
