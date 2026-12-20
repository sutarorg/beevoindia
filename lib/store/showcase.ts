import type {
  Store,
  StoreCategory,
  StoreCollection,
  StoreImage,
  StoreOption,
  StoreProduct,
  StoreVariant,
} from "./contracts";

const IMAGE_WIDTH = 1752;
const IMAGE_HEIGHT = 2336;

function assetImage(asset: string, alt: string, width = IMAGE_WIDTH, height = IMAGE_HEIGHT): StoreImage {
  return { src: `/images/${asset}.avif`, alt, width, height };
}

function image(category: StoreCategory, alt: string): StoreImage {
  return assetImage(`store-${category}`, alt);
}

function contextImage(category: StoreCategory, alt: string): StoreImage {
  if (category === "clothing") return assetImage("clothes", alt, 1817, 2272);
  if (category === "jewellery") return assetImage("jewellery", alt, 1817, 2272);
  if (category === "home") return assetImage("about-studio", alt, 2336, 1752);
  return assetImage("small-business", alt, 2336, 1752);
}

function slugify(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function makeVariants(productId: string, options: StoreOption[], priceMinor: number): StoreVariant[] {
  let combinations: Array<Record<string, string>> = [{}];
  for (const option of options) {
    combinations = combinations.flatMap((combination) =>
      option.values.map((value) => ({ ...combination, [option.name]: value })),
    );
  }
  return combinations.map((combination) => {
    const label = options.map((option) => combination[option.name]).join(" · ");
    return {
      id: `${productId}-${slugify(label)}`,
      label,
      options: combination,
      priceMinor,
      // Showcase variants are selectable UI fixtures, not stock claims.
      availability: "unknown",
    };
  });
}

type ProductInput = {
  id: string;
  slug: string;
  name: string;
  description: string;
  details: string[];
  collectionSlug: string;
  category: StoreCategory;
  alt: string;
  imageAsset?: string;
  imageWidth?: number;
  imageHeight?: number;
  priceMinor: number;
  options: StoreOption[];
};

function product(input: ProductInput): StoreProduct {
  const productImage = input.imageAsset
    ? assetImage(input.imageAsset, input.alt, input.imageWidth, input.imageHeight)
    : image(input.category, input.alt);
  const context = contextImage(input.category, `${input.alt}, illustrative catalogue context`);
  const alternate = context.src === productImage.src ? image(input.category, `${input.alt}, illustrative context view`) : context;
  return {
    id: input.id,
    slug: input.slug,
    name: input.name,
    description: input.description,
    details: input.details,
    collectionSlug: input.collectionSlug,
    images: [productImage, alternate],
    priceMinor: input.priceMinor,
    currency: "INR",
    options: input.options,
    variants: makeVariants(input.id, input.options, input.priceMinor),
    serverBacked: false,
  };
}

function collection(id: string, slug: string, name: string, description: string): StoreCollection {
  return { id, slug, name, description };
}

function store(input: {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  category: StoreCategory;
  collections: StoreCollection[];
  products: StoreProduct[];
}): Store {
  return {
    ...input,
    heroImage: input.products[0]?.images[0] ?? image(input.category, `${input.name} showcase artwork`),
    source: "showcase",
    serverBacked: false,
  };
}

const clothingProducts: StoreProduct[] = [
  product({
    id: "clothing-linen-shirt",
    slug: "linen-everyday-shirt",
    name: "Linen everyday shirt",
    description: "A relaxed, light-looking shirt presented as an illustrative clothing catalogue item.",
    details: ["Showcase fabric description", "Showcase size and care information", "Seller confirmation required for real measurements"],
    collectionSlug: "everyday-clothing",
    category: "clothing",
    alt: "Folded sage linen shirt in an illustrative clothing catalogue",
    priceMinor: 129900,
    options: [
      { name: "Colour", values: ["Sage", "Clay"] },
      { name: "Size", values: ["S", "M", "L"] },
    ],
  }),
  product({
    id: "clothing-cotton-tote",
    slug: "cotton-everyday-tote",
    name: "Cotton everyday tote",
    description: "A simple canvas-style tote used to demonstrate visible variant buttons.",
    details: ["Illustrative product only", "No live size, stock, or dispatch claim"],
    collectionSlug: "accessories",
    category: "clothing",
    alt: "Natural cotton tote in an illustrative clothing catalogue",
    imageAsset: "store-tote",
    priceMinor: 59900,
    options: [{ name: "Colour", values: ["Natural", "Forest"] }],
  }),
  product({
    id: "clothing-cotton-kurta",
    slug: "cotton-everyday-kurta",
    name: "Cotton everyday kurta",
    description: "An illustrative kurta for exploring a mobile-first product detail layout.",
    details: ["Showcase product details", "Real product information is not published"],
    collectionSlug: "everyday-clothing",
    category: "clothing",
    alt: "Neutral cotton kurta in an illustrative clothing catalogue",
    imageAsset: "store-kurta",
    priceMinor: 159900,
    options: [{ name: "Size", values: ["M", "L", "XL"] }],
  }),
];

const jewelleryProducts: StoreProduct[] = [
  product({
    id: "jewellery-pendant",
    slug: "everyday-pendant-necklace",
    name: "Everyday pendant necklace",
    description: "A minimal pendant shown as sample jewellery catalogue content.",
    details: ["Illustrative metal and length choices", "No hallmark, material, or stock claim"],
    collectionSlug: "necklaces",
    category: "jewellery",
    alt: "Gold-toned pendant necklace in an illustrative jewellery catalogue",
    priceMinor: 89900,
    options: [
      { name: "Finish", values: ["Gold-tone", "Silver-tone"] },
      { name: "Length", values: ["40 cm", "45 cm"] },
    ],
  }),
  product({
    id: "jewellery-studs",
    slug: "everyday-stud-earrings",
    name: "Everyday stud earrings",
    description: "A small stud pair used to demonstrate a compact product gallery.",
    details: ["Sample product only", "Seller must confirm real materials and availability"],
    collectionSlug: "earrings",
    category: "jewellery",
    alt: "Stud earrings in an illustrative jewellery catalogue",
    imageAsset: "store-studs",
    priceMinor: 54900,
    options: [{ name: "Finish", values: ["Polished", "Matte"] }],
  }),
  product({
    id: "jewellery-bangles",
    slug: "everyday-bangle-pair",
    name: "Everyday bangle pair",
    description: "An illustrative bangle set for the jewellery showcase preview.",
    details: ["No live inventory or delivery promise", "Showcase details only"],
    collectionSlug: "earrings",
    category: "jewellery",
    alt: "Bangle pair in an illustrative jewellery catalogue",
    imageAsset: "store-bangles",
    priceMinor: 74900,
    options: [{ name: "Finish", values: ["Gold-tone", "Silver-tone"] }],
  }),
];

const homeProducts: StoreProduct[] = [
  product({
    id: "home-ceramic-vase",
    slug: "handmade-ceramic-vase",
    name: "Handmade ceramic vase",
    description: "A terracotta-style vase presented as an illustrative home catalogue item.",
    details: ["Showcase size choices", "Real dimensions and care require seller confirmation"],
    collectionSlug: "home-decor",
    category: "home",
    alt: "Terracotta ceramic vase in an illustrative home catalogue",
    priceMinor: 69900,
    options: [{ name: "Size", values: ["Small", "Large"] }],
  }),
  product({
    id: "home-wooden-tray",
    slug: "wooden-serving-tray",
    name: "Wooden serving tray",
    description: "A simple wooden tray used to demonstrate product options and cart editing.",
    details: ["Illustrative product only", "No live stock or shipping claim"],
    collectionSlug: "home-essentials",
    category: "home",
    alt: "Wooden serving tray in an illustrative home catalogue",
    imageAsset: "store-tray",
    priceMinor: 49900,
    options: [{ name: "Set", values: ["Single", "Set of two"] }],
  }),
  product({
    id: "home-tableware",
    slug: "ceramic-tableware-set",
    name: "Ceramic tableware set",
    description: "An illustrative set of handmade ceramic tableware for exploring the standard storefront renderer.",
    details: ["Sample tableware details only", "Real dimensions, care, and availability require seller confirmation"],
    collectionSlug: "home-decor",
    category: "home",
    alt: "Ceramic tableware set in an illustrative home catalogue",
    imageAsset: "store-tableware",
    imageWidth: 1200,
    imageHeight: 900,
    priceMinor: 39900,
    options: [{ name: "Colour", values: ["Terracotta", "Cream"] }],
  }),
];

const beautyProducts: StoreProduct[] = [
  product({
    id: "beauty-face-oil",
    slug: "everyday-face-oil",
    name: "Everyday face oil",
    description: "An illustrative skincare bottle for the home and beauty showcase.",
    details: ["No ingredient, skin-safety, or performance claim", "Real product information is not published"],
    collectionSlug: "skin-care",
    category: "beauty",
    alt: "Amber skincare bottle in an illustrative beauty catalogue",
    priceMinor: 84900,
    options: [{ name: "Size", values: ["30 ml", "50 ml"] }],
  }),
  product({
    id: "beauty-cotton-pouch",
    slug: "cotton-care-pouch",
    name: "Cotton care pouch",
    description: "A canvas-style pouch used to demonstrate a second product category in the showcase.",
    details: ["Illustrative product only", "No live stock or delivery claim"],
    collectionSlug: "everyday-essentials",
    category: "beauty",
    alt: "Cotton pouch in an illustrative beauty catalogue",
    imageAsset: "store-pouch",
    priceMinor: 44900,
    options: [{ name: "Colour", values: ["Sand", "Forest"] }],
  }),
  product({
    id: "beauty-ceramic-dish",
    slug: "ceramic-essential-dish",
    name: "Ceramic essential dish",
    description: "A small ceramic dish shown as sample home and beauty content.",
    details: ["Showcase details only", "Seller confirmation required for a real order"],
    collectionSlug: "everyday-essentials",
    category: "beauty",
    alt: "Ceramic dish in an illustrative beauty catalogue",
    imageAsset: "store-dish",
    imageWidth: 800,
    imageHeight: 900,
    priceMinor: 34900,
    options: [{ name: "Finish", values: ["Cream", "Terracotta"] }],
  }),
];

export const SHOWCASE_STORES: Store[] = [
  store({
    slug: "clothing-preview",
    name: "Sage & Thread",
    tagline: "Everyday layers, thoughtfully shown.",
    description: "A clearly labelled clothing showcase for exploring product variants, galleries, and a store-scoped preview cart.",
    category: "clothing",
    collections: [
      collection("clothing-everyday", "everyday-clothing", "Everyday clothing", "Illustrative shirts, kurtas, and everyday layers."),
      collection("clothing-accessories", "accessories", "Accessories", "Sample canvas accessories for the clothing preview."),
    ],
    products: clothingProducts,
  }),
  store({
    slug: "jewellery-preview",
    name: "Noor Jewels",
    tagline: "Small details, beautifully considered.",
    description: "A clearly labelled jewellery showcase for exploring finishes, lengths, and accessible product galleries.",
    category: "jewellery",
    collections: [
      collection("jewellery-necklaces", "necklaces", "Necklaces", "Illustrative pendant and chain choices."),
      collection("jewellery-earrings", "earrings", "Earrings & bangles", "Sample earrings and bangle finishes."),
    ],
    products: jewelleryProducts,
  }),
  store({
    slug: "home-preview",
    name: "Mitti Home",
    tagline: "Warm objects for everyday spaces.",
    description: "A clearly labelled home showcase with sample ceramics, trays, and decorative accessories.",
    category: "home",
    collections: [
      collection("home-decor", "home-decor", "Home décor", "Illustrative ceramics and decorative objects."),
      collection("home-essentials", "home-essentials", "Home essentials", "Sample practical pieces for everyday spaces."),
    ],
    products: homeProducts,
  }),
  store({
    slug: "beauty-preview",
    name: "Good Day Beauty",
    tagline: "Simple rituals, calm presentation.",
    description: "A clearly labelled home and beauty showcase. No ingredient, performance, inventory, or delivery claims are made.",
    category: "beauty",
    collections: [
      collection("beauty-skin-care", "skin-care", "Skin care", "Illustrative skincare packaging and sample sizes."),
      collection("beauty-essentials", "everyday-essentials", "Everyday essentials", "Sample pouches and ceramic accessories."),
    ],
    products: beautyProducts,
  }),
];

export function getShowcaseStore(slug: string): Store | undefined {
  return SHOWCASE_STORES.find((candidate) => candidate.slug === slug);
}

export function getShowcaseProduct(storeSlug: string, productSlug: string): StoreProduct | undefined {
  return getShowcaseStore(storeSlug)?.products.find((candidate) => candidate.slug === productSlug);
}

export function getShowcaseCollection(storeSlug: string, collectionSlug: string): StoreCollection | undefined {
  return getShowcaseStore(storeSlug)?.collections.find((candidate) => candidate.slug === collectionSlug);
}
