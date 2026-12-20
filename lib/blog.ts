export type ArticleSection = {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
};

export type Article = {
  slug: string;
  title: string;
  description: string;
  category: string;
  image: string;
  imageAlt: string;
  imageWidth: number;
  imageHeight: number;
  // Optional only when an editorial source supplies verified values.
  publishedAt?: string;
  updatedAt?: string;
  relatedSlugs: string[];
  sections: ArticleSection[];
};

export const articles: Article[] = [
  {
    slug: "product-photography-indian-sellers",
    title: "Product photography for Indian online stores: a practical phone guide",
    description: "A useful, low-cost workflow for clear physical-product photographs, consistent catalogues, and fewer customer surprises.",
    category: "Product photography",
    image: "/images/blog-photography.avif",
    imageAlt: "A seller setting up a phone to photograph a folded garment in a home studio",
    imageWidth: 2560,
    imageHeight: 1600,
    relatedSlugs: ["catalogue-copy-that-helps-customers-choose", "launch-your-first-online-store"],
    sections: [
      {
        heading: "Start with the decision the photograph needs to support",
        paragraphs: [
          "A catalogue photograph is not only decoration. It helps a customer understand what they are requesting before they message you. Start with one clear question: what should someone notice first—the shape, colour, size, material, or a finishing detail?",
          "For clothing, show the full garment and a close detail. For jewellery, include the full piece and a close view of the clasp or finish. For home goods, show scale with a familiar object only when it is accurate and does not make the product look different from what arrives.",
        ],
        bullets: [
          "Use a clean, consistent background for the main catalogue image.",
          "Add secondary images for details, scale, and use.",
          "Keep props and packaging honest; do not hide what is included.",
        ],
      },
      {
        heading: "Make light repeatable, not perfect",
        paragraphs: [
          "Window light can work well for a small catalogue, but it changes through the day. Choose a nearby time window, diffuse direct sun with a sheer curtain, and avoid mixing a warm room lamp with daylight. If colours matter, check the photograph on more than one screen.",
          "A simple white card opposite the window can soften shadows. For reflective jewellery or glossy ceramics, move the light source rather than chasing a reflection with editing. The aim is a truthful image, not a stylised one that misrepresents the piece.",
        ],
      },
      {
        heading: "Build a repeatable shot list",
        paragraphs: [
          "Use the same camera position and crop for every main image so the catalogue feels easy to scan. Take one test frame, check sharpness at full size, and then photograph the rest of the session. A phone's rear camera and a stable surface are enough to begin.",
        ],
        bullets: [
          "Main image: the whole physical product.",
          "Detail image: material, print, clasp, stitch, or finish.",
          "Scale image: dimensions or a safe, relevant reference.",
          "Context image: the product in use, clearly labelled as such.",
        ],
      },
      {
        heading: "Edit for accuracy and speed",
        paragraphs: [
          "Correct white balance before brightness or contrast. Avoid heavy filters that change the colour of fabric, metal, or stone. Crop consistently, remove dust only when it is safe to do so, and export a sensible web size instead of uploading a large original file.",
          "Keep a simple naming convention such as product-size-colour-view. It makes it easier to match the right image to the right variant during catalogue setup.",
        ],
      },
    ],
  },
  {
    slug: "whatsapp-order-requests-without-confusion",
    title: "WhatsApp order requests without the usual confusion",
    description: "A clear checklist for confirming items, variants, prices, payment, and delivery when a customer request continues on WhatsApp.",
    category: "Orders & WhatsApp",
    image: "/images/blog-whatsapp.avif",
    imageAlt: "A seller and customer speaking on a phone beside a packed physical order",
    imageWidth: 2560,
    imageHeight: 1600,
    relatedSlugs: ["catalogue-copy-that-helps-customers-choose", "stock-and-variants-for-small-catalogues"],
    sections: [
      {
        heading: "Treat the handoff as the beginning of a conversation",
        paragraphs: [
          "A store can help a customer identify a physical product and send a request, but a WhatsApp handoff is not proof of payment, dispatch, or delivery. Use the conversation to confirm the details that the store cannot verify for you.",
          "This distinction protects both sides. It also makes your own follow-up more consistent: you know which part belongs to the catalogue and which part belongs to the sale.",
        ],
      },
      {
        heading: "Confirm the request in one message",
        paragraphs: [
          "Repeat the product name, selected variant, quantity, and any important options. Then state the total product price and any delivery or packaging charges separately. Do not let a customer discover an unexpected charge only after they have agreed to the request.",
        ],
        bullets: [
          "Product and exact variant",
          "Quantity and available stock",
          "Item price and any additional charges",
          "Delivery arrangement and expected timing you can genuinely confirm",
        ],
      },
      {
        heading: "Keep payment and delivery separate from the store",
        paragraphs: [
          "BEEVO does not collect seller-customer product payments. Agree on the payment method with your customer directly and record what was actually confirmed. If you use a courier or another service, explain its role and limitations rather than implying that BEEVO tracks the shipment.",
          "If a customer asks to change an item or cancel, update the conversation and your own records. A message sent is not the same as an order completed.",
        ],
      },
      {
        heading: "Use consent and plain language",
        paragraphs: [
          "Only contact people who have provided their number and given permission for the messages you send. Follow WhatsApp's current business policy and applicable law, make opting out easy, and do not add customers to groups without permission. Keep messages clear and relevant rather than using pressure or false urgency.",
          "When you need to confirm a detail that is uncertain, say so. A careful answer builds more trust than a quick guess.",
        ],
      },
    ],
  },
  {
    slug: "stock-and-variants-for-small-catalogues",
    title: "Stock and variants for small catalogues that still need accuracy",
    description: "A simple system for tracking size, colour, bundles, and physical stock without building a complicated inventory operation.",
    category: "Catalogue management",
    image: "/images/blog-stock.avif",
    imageAlt: "Organised physical clothing inventory and blank boxes on a wooden table",
    imageWidth: 2560,
    imageHeight: 1600,
    relatedSlugs: ["product-photography-indian-sellers", "whatsapp-order-requests-without-confusion"],
    sections: [
      {
        heading: "Decide where one stock number is not enough",
        paragraphs: [
          "A single quantity can be enough for a simple product with one version. It becomes misleading when a medium shirt and a large shirt have different availability, or when two colours are not equally stocked. Track variants separately when customers need to know which option they can request.",
          "BEEVO's physical-product model includes variants and stock details. The accuracy of those details still depends on your catalogue routine.",
        ],
      },
      {
        heading: "Give every variant a clear identity",
        paragraphs: [
          "Use a short internal label for each option, such as KURTA-M-SAGE. It does not need to be a technical barcode system. The important thing is that the label connects the product, variant, and physical unit consistently.",
        ],
        bullets: [
          "Write the variant name exactly as it appears in the store.",
          "Record the unit you count: each, pair, set, or bundle.",
          "Keep damaged or unsaleable items out of available stock.",
          "Note when stock was last checked.",
        ],
      },
      {
        heading: "Choose a routine you can sustain",
        paragraphs: [
          "A small business does not need a complicated warehouse process. Pick a regular count for fast-moving items and a monthly review for the rest. Record sales, returns, damage, and new deliveries in the same place so the catalogue is not relying on memory.",
          "Before sharing a store link, check a small sample of products against the physical shelf. This is especially useful when a bundle contains several items or a variant has a different price.",
        ],
      },
      {
        heading: "Handle a request before you promise it",
        paragraphs: [
          "When a customer sends a request, confirm the variant and quantity with you before giving a firm availability answer. If stock changes, tell the customer promptly and agree on the next step. Do not create artificial scarcity or hide a stockout to keep a conversation going.",
        ],
      },
    ],
  },
  {
    slug: "launch-your-first-online-store",
    title: "Launch your first online store without losing the plot",
    description: "A focused launch checklist for account setup, a physical catalogue, a fixed plan, publishing eligibility, and a clear WhatsApp handoff.",
    category: "Store launch",
    image: "/images/blog-launch.avif",
    imageAlt: "An independent seller at a laptop beside physical products and a phone",
    imageWidth: 2560,
    imageHeight: 1600,
    relatedSlugs: ["product-photography-indian-sellers", "pricing-physical-products-in-india"],
    sections: [
      {
        heading: "Define the smallest useful launch",
        paragraphs: [
          "You do not need to fill a store with every product you own on day one. Choose a small, coherent set of physical products that represents what you sell and can be described accurately. A focused catalogue is easier to maintain and easier for a visitor to understand.",
          "Write down the one thing your store should make clear: what you sell, who it is for, and how a customer can ask for it.",
        ],
      },
      {
        heading: "Follow the account and plan steps in order",
        paragraphs: [
          "Start at the BEEVO signup page, follow the account and email verification steps in the secure application flow, and set up one independent store. Add your physical products before choosing a fixed paid term. The plan does not replace account creation or store eligibility.",
        ],
        bullets: [
          "Create and verify the account.",
          "Set up your seller-facing brand details.",
          "Add accurate physical products and variants.",
          "Choose ₹299 / 1 month, ₹799 / 3 months, or ₹2,499 / 12 months.",
          "Complete publishing eligibility and share the store URL.",
        ],
      },
      {
        heading: "Make the order path easy to explain",
        paragraphs: [
          "Before launch, write the customer journey in plain language: browse the catalogue, select options, send a request, continue on WhatsApp, and agree on payment and delivery with you. This is different from a conventional checkout, and customers should understand that difference.",
          "BEEVO's subscription payment is separate. Your customer's product payment is arranged directly with you; BEEVO does not collect it.",
        ],
      },
      {
        heading: "Promote the store with useful content",
        paragraphs: [
          "Share the store link where your audience already finds you, following the rules of each platform. Use posts that show a product, explain a detail, or answer a common question. A clear link in your bio and relevant stories is more useful than a constant stream of generic advertisements.",
          "After launch, review which products generate questions and improve the photographs or descriptions. Keep the catalogue accurate as stock changes.",
        ],
      },
    ],
  },
  {
    slug: "pricing-physical-products-in-india",
    title: "Pricing physical products in India: make the total easy to understand",
    description: "A practical framework for product price, charges, margins, and clear customer communication—without hidden fees or false urgency.",
    category: "Pricing & trust",
    image: "/images/small-business.avif",
    imageAlt: "A small physical-goods business with organised products and a laptop",
    imageWidth: 2336,
    imageHeight: 1752,
    relatedSlugs: ["launch-your-first-online-store", "catalogue-copy-that-helps-customers-choose"],
    sections: [
      {
        heading: "Start with the full cost of the sale",
        paragraphs: [
          "A selling price should cover more than the item itself. Consider production or purchase cost, packaging, delivery, payment charges you agree to bear, returns, and your time. This is a business calculation, not a promise that one formula fits every product.",
          "Write the numbers down before you publish. A price that looks attractive but cannot be sustained creates avoidable customer conversations later.",
        ],
      },
      {
        heading: "Show the total and its parts",
        paragraphs: [
          "Customers should be able to understand the product price and any additional charges before they request an order. If delivery, packaging, or another charge applies, identify it clearly rather than burying it in a message after the request.",
          "BEEVO's subscription price is separate from your product price. Do not add BEEVO's plan cost to a customer's order unless you have a separately agreed business arrangement; the platform does not collect that product payment.",
        ],
      },
      {
        heading: "Use discounts honestly",
        paragraphs: [
          "If you offer a discount, show the normal price and the discounted price in a way that is accurate for the period. Do not invent a crossed-out price, manufacture scarcity, or use a countdown that does not reflect a real offer.",
          "A clear price and a straightforward request process are more durable than a temporary spike created by confusing terms.",
        ],
      },
      {
        heading: "Review as you learn",
        paragraphs: [
          "Keep a simple record of costs, stock movement, and customer questions. When a question repeats, improve the product information or pricing explanation. When a cost changes, update the price and communicate any change to existing customers fairly.",
        ],
      },
    ],
  },
  {
    slug: "catalogue-copy-that-helps-customers-choose",
    title: "Catalogue copy that helps customers choose the right physical product",
    description: "Specific, honest product descriptions for clothing, jewellery, and handmade goods—plus a promotion plan that does not rely on hype.",
    category: "Catalogue writing",
    image: "/images/clothes.avif",
    imageAlt: "Physical clothing arranged for a clear online catalogue",
    imageWidth: 1817,
    imageHeight: 2272,
    relatedSlugs: ["product-photography-indian-sellers", "whatsapp-order-requests-without-confusion"],
    sections: [
      {
        heading: "Write for the question behind the click",
        paragraphs: [
          "A good product description answers the questions a customer would ask if they were standing beside you. For clothing, that may be fabric, size, fit, and care. For jewellery, it may be material, finish, and clasp. For handmade goods, it may be dimensions and natural variation.",
          "Use specific language instead of broad claims such as premium quality or perfect for everyone. Let the details show the value.",
        ],
      },
      {
        heading: "Use a simple description pattern",
        paragraphs: [
          "Start with the product name and the most important use. Follow with the details that affect a choice, then include care, packaging, and any limitations. Keep the tone human and concise.",
        ],
        bullets: [
          "What is it made of, and what are its dimensions?",
          "Which variants and options are available?",
          "How should it be used, cleaned, or stored?",
          "What is included in the physical package?",
          "Are there any variations a customer should expect?",
        ],
      },
      {
        heading: "Keep claims within your knowledge",
        paragraphs: [
          "Do not claim a product is organic, certified, durable for a specific period, or suitable for a medical purpose without a reliable basis. Accurate, modest descriptions are more trustworthy than exaggerated ones. Sellers remain responsible for lawful and truthful catalogue content.",
          "If a detail is unknown, say that you will confirm it rather than filling the gap with a guess.",
        ],
      },
      {
        heading: "Turn the description into useful promotion",
        paragraphs: [
          "Use one strong detail in a social post, one care tip in a story, and one clear store link in your bio. This gives your audience a reason to visit without repeating the same sales pitch. Follow each platform's rules and keep customer permission in mind when sharing anyone else's content.",
        ],
      },
    ],
  },
];

export function getArticle(slug: string) {
  return articles.find((article) => article.slug === slug);
}

export function articlePlainText(article: Article) {
  return article.sections
    .flatMap((section) => [section.heading, ...section.paragraphs, ...(section.bullets ?? [])])
    .join(" ");
}

export const articleCategories = Array.from(new Set(articles.map((article) => article.category))).sort();
