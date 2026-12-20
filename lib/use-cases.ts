export type UseCase = {
  slug: string;
  name: string;
  shortName: string;
  eyebrow: string;
  description: string;
  heroTitle: string;
  heroDescription: string;
  image: string;
  imageAlt: string;
  imageWidth: number;
  imageHeight: number;
  painPoints: Array<{ title: string; body: string }>;
  catalogueTitle: string;
  catalogueDescription: string;
  catalogue: Array<{ name: string; detail: string; note: string }>;
  whatsappTitle: string;
  whatsappDescription: string;
  whatsappSteps: Array<{ title: string; body: string }>;
  featuresTitle: string;
  features: Array<{ title: string; body: string }>;
  gettingStartedTitle: string;
  gettingStarted: Array<string>;
  faqs: Array<{ question: string; answer: string }>;
};

export const useCases: UseCase[] = [
  {
    slug: "clothes",
    name: "Clothing sellers",
    shortName: "Clothes",
    eyebrow: "For clothing & apparel sellers",
    description: "Present physical clothing with clear sizes, colours, and stock details before a WhatsApp order request begins.",
    heroTitle: "Make every size and colour easy to understand.",
    heroDescription:
      "Build an independent clothing store around the details customers actually ask about: fit, size, colour, fabric, and availability. Then continue the conversation on WhatsApp.",
    image: "/images/clothes.avif",
    imageAlt: "Folded physical clothing arranged on a warm studio table",
    imageWidth: 1817,
    imageHeight: 2272,
    painPoints: [
      {
        title: "Scattered chat threads",
        body: "When sizes and colours live only in separate conversations, it becomes difficult to keep track of what a customer actually selected.",
      },
      {
        title: "Unclear availability",
        body: "A customer may ask about a size that is already out of stock. A visible variant and stock view gives both sides a clearer starting point.",
      },
      {
        title: "Inconsistent product information",
        body: "Measurements and care instructions are easier to compare when they sit beside the same product rather than being repeated from memory.",
      },
    ],
    catalogueTitle: "A catalogue that speaks clothing.",
    catalogueDescription:
      "This illustrative catalogue shows how an apparel seller can organise physical products without hiding the details that drive a confident request.",
    catalogue: [
      { name: "Everyday cotton kurta", detail: "Sizes S–XL · sage, ivory, rust", note: "Show fabric and care notes beside the size guide." },
      { name: "Hand-block printed shirt", detail: "Colours: indigo, terracotta", note: "Use close-up images so the print is not a surprise." },
      { name: "Linen blend set", detail: "Size and colour variants · stock by option", note: "Keep each variant's availability visible." },
    ],
    whatsappTitle: "From a clothing request to a clear conversation.",
    whatsappDescription:
      "BEEVO does not collect the customer's payment. It hands the request to you so you can confirm the exact garment, variant, price, and delivery arrangement.",
    whatsappSteps: [
      { title: "Customer chooses options", body: "The customer reviews the catalogue and selects a size and colour." },
      { title: "Request moves to WhatsApp", body: "The selected request is handed to you in the WhatsApp conversation." },
      { title: "You confirm directly", body: "Confirm availability, total price, delivery, and payment with the customer yourself." },
    ],
    featuresTitle: "Apparel details that belong in the store.",
    features: [
      { title: "Size and colour variants", body: "Make the selected option explicit instead of relying on a long chat message." },
      { title: "Variant stock details", body: "Keep availability attached to the relevant option and update it as your physical stock changes." },
      { title: "Product photography", body: "Use clear front, back, detail, and scale images to reduce uncertainty." },
      { title: "Order request management", body: "Keep the seller-side request organised while the actual sale conversation stays with you." },
    ],
    gettingStartedTitle: "A practical first catalogue.",
    gettingStarted: [
      "Create your account and set up one independent clothing store.",
      "Add three to five representative products with clear photographs and accurate descriptions.",
      "Create size and colour variants, then check the stock details for every option.",
      "Choose a fixed paid term and complete account, verification, and publishing eligibility steps.",
      "Share your store link and use WhatsApp to confirm each order request directly.",
    ],
    faqs: [
      { question: "Can customers pay for clothing through BEEVO?", answer: "No. BEEVO does not collect seller-customer product payments. You arrange payment with the customer during your WhatsApp conversation." },
      { question: "Can I list different sizes separately?", answer: "Yes. Size and colour variants and stock details are part of the physical-product catalogue model." },
      { question: "Can I sell digital clothing designs or templates?", answer: "No. BEEVO is for physical products only, not downloadable designs, files, or services." },
      { question: "Who handles delivery?", answer: "You and your customer arrange delivery directly. BEEVO does not provide courier tracking or shipping integrations." },
    ],
  },
  {
    slug: "jewellery",
    name: "Jewellery sellers",
    shortName: "Jewellery",
    eyebrow: "For jewellery & accessory sellers",
    description: "Show the material, finish, variants, and close-up details of physical jewellery before the order conversation continues on WhatsApp.",
    heroTitle: "Let the details of every piece do the talking.",
    heroDescription:
      "Create a jewellery catalogue where material, size, colour, and close-up photography are easy to review. BEEVO hands the order request to you for a direct WhatsApp conversation.",
    image: "/images/jewellery.avif",
    imageAlt: "Gold-toned physical jewellery arranged on stone and green linen",
    imageWidth: 1817,
    imageHeight: 2272,
    painPoints: [
      { title: "Small details get lost", body: "Clasp type, finish, stone, and size differences are hard to communicate through a single distant photograph." },
      { title: "Variants become ambiguous", body: "Customers need to know exactly which pair or pendant they are requesting, not just the product name." },
      { title: "Care information is easy to miss", body: "Storage and care guidance belongs with the product so the customer can make an informed request." },
    ],
    catalogueTitle: "A closer look, built into the catalogue.",
    catalogueDescription:
      "Use this illustrative jewellery presentation to show how material and variant details can sit alongside strong product imagery.",
    catalogue: [
      { name: "Gold-toned jhumka earrings", detail: "finish: matte · size: standard", note: "Add a close-up of the clasp and finish." },
      { name: "Pearl-drop pendant", detail: "Variants: gold tone, silver tone", note: "Keep the material description specific and accurate." },
      { name: "Kundan-style statement set", detail: "stone and metal details · stock by variant", note: "Show scale and packaging in a separate image." },
    ],
    whatsappTitle: "A considered request, not a payment checkout.",
    whatsappDescription:
      "The store helps the customer identify the piece. You then confirm the variant, price, care guidance, delivery, and payment directly on WhatsApp.",
    whatsappSteps: [
      { title: "Customer reviews the piece", body: "Photographs and material details help the customer identify exactly what they want." },
      { title: "Variant request is handed off", body: "The selected piece and options continue to you through WhatsApp." },
      { title: "You confirm the sale", body: "Arrange product payment, packaging, delivery, and any return questions directly." },
    ],
    featuresTitle: "Jewellery-specific catalogue controls.",
    features: [
      { title: "Material and finish details", body: "Write precise, honest descriptions instead of relying on generic product language." },
      { title: "Colour and size variants", body: "Distinguish tones and sizes so the request is unambiguous." },
      { title: "Detail photography", body: "Use close-ups for clasps, stones, and finishing details alongside full-piece shots." },
      { title: "Stock by variant", body: "Keep availability attached to the exact piece the customer is asking about." },
    ],
    gettingStartedTitle: "Start with a small, careful collection.",
    gettingStarted: [
      "Create your account and set up one independent jewellery store.",
      "Photograph each piece in natural light, including a close-up of important details.",
      "Add accurate material, finish, size, and variant information.",
      "Choose a fixed paid term and complete the account and store eligibility steps.",
      "Share your store link and confirm each request and product payment with the customer yourself.",
    ],
    faqs: [
      { question: "Can I show different metal tones as variants?", answer: "Yes. Colour variants and variant stock details can be used to distinguish the available pieces." },
      { question: "Does BEEVO verify jewellery authenticity?", answer: "No. Sellers are responsible for accurate descriptions, lawful content, and the authenticity of the physical products they offer." },
      { question: "Can customers pay through the store?", answer: "No. Product payment is arranged directly between you and your customer. Razorpay is only for BEEVO subscriptions." },
      { question: "Can I sell digital jewellery designs?", answer: "No. Downloadable designs and digital files are outside BEEVO's physical-product scope." },
    ],
  },
  {
    slug: "instagram-sellers",
    name: "Instagram sellers",
    shortName: "Instagram sellers",
    eyebrow: "For creators & Instagram sellers",
    description: "Turn a physical-product catalogue into an independent store link your audience can review before a WhatsApp order request.",
    heroTitle: "Keep your audience close. Give your catalogue a home.",
    heroDescription:
      "You already share physical products through your social channels. BEEVO gives those products an independent storefront and hands order requests back to you on WhatsApp—without turning BEEVO into a marketplace.",
    image: "/images/instagram-seller.avif",
    imageAlt: "Indian creator packing a physical order in a home workspace",
    imageWidth: 1817,
    imageHeight: 2272,
    painPoints: [
      { title: "Catalogue posts disappear", body: "New content can bury the products and details your audience needs to make a decision." },
      { title: "DMs become repetitive", body: "Answering the same size, price, and availability questions one by one takes time away from creating and packing." },
      { title: "The store and chat feel disconnected", body: "A clear handoff helps the customer move from browsing to a direct conversation without pretending a payment happened." },
    ],
    catalogueTitle: "Your physical catalogue, with room to breathe.",
    catalogueDescription:
      "This illustrative presentation shows how a creator can organise products into a simple independent store rather than relying only on a feed.",
    catalogue: [
      { name: "Weekend linen shirt", detail: "Sizes and colours · stock details", note: "Use a consistent cover image and a clear variant list." },
      { name: "Handmade cotton tote", detail: "Physical product · care note", note: "Show the product in use and include material details." },
      { name: "Small-batch jewellery set", detail: "Finish and variant details", note: "Keep the request specific to the exact piece." },
    ],
    whatsappTitle: "Your audience moves from discovery to conversation.",
    whatsappDescription:
      "BEEVO is not a social media algorithm or a marketplace. It provides the store layer; you keep the creator relationship and the order conversation.",
    whatsappSteps: [
      { title: "Share your store link", body: "Add the independent store URL to your bio, stories, or product posts where platform rules allow." },
      { title: "Customer sends a request", body: "The selected physical product and options continue to you through WhatsApp." },
      { title: "You close the loop", body: "Confirm the item, price, payment, and delivery directly with your audience member." },
    ],
    featuresTitle: "A store layer for your existing workflow.",
    features: [
      { title: "Independent store URL", body: "Give your audience a dedicated destination instead of scattering catalogue details across posts." },
      { title: "Physical variants and stock", body: "Keep size, colour, and availability details visible before the request." },
      { title: "WhatsApp handoff", body: "Continue the order conversation with you rather than adding a BEEVO customer checkout." },
      { title: "Basic store insights", body: "Review basic store activity without treating it as a promise of social reach or sales." },
    ],
    gettingStartedTitle: "Move your catalogue without losing your voice.",
    gettingStarted: [
      "Create your account and set up one store that reflects your creator brand.",
      "Add the physical products you already show, with clear photographs and accurate details.",
      "Choose a fixed paid term and complete account, verification, and publishing eligibility steps.",
      "Share your store link in your bio and relevant posts, following each platform's rules.",
      "Use WhatsApp to confirm every request and arrange product payment directly.",
    ],
    faqs: [
      { question: "Does BEEVO post to Instagram for me?", answer: "No. BEEVO provides a store and WhatsApp handoff. You remain responsible for your social content and sharing." },
      { question: "Can customers check out and pay inside my store?", answer: "No. Customers send an order request and continue to you on WhatsApp. Product payment is between you and the customer." },
      { question: "Can I sell digital creator templates or downloads?", answer: "No. BEEVO is only for physical products, not digital creator assets or services." },
      { question: "Do I need a separate store for each product?", answer: "No. One independent store can hold your physical catalogue with variants and stock details." },
    ],
  },
  {
    slug: "small-business",
    name: "Small businesses",
    shortName: "Small business",
    eyebrow: "For small & independent businesses",
    description: "Give a growing physical-goods business one organised catalogue, clear order requests, and seller-controlled store details.",
    heroTitle: "A simpler storefront for the business you already run.",
    heroDescription:
      "Bring your physical products into one independent store, keep variants and stock understandable, and receive order requests through WhatsApp without taking on a marketplace model.",
    image: "/images/small-business.avif",
    imageAlt: "Small business owner with physical handmade goods and organised inventory",
    imageWidth: 2336,
    imageHeight: 1752,
    painPoints: [
      { title: "Too many tools for one task", body: "A catalogue, chat, and order notes can become disconnected when a small team is already stretched." },
      { title: "Product information drifts", body: "Different team members may describe the same item differently or miss a stock change." },
      { title: "Growth should not mean a marketplace", body: "A small business can use an independent store without surrendering its brand or customer relationship to a platform." },
    ],
    catalogueTitle: "One organised view of what you make and sell.",
    catalogueDescription:
      "Use this illustrative workspace to see how a small physical-goods business can keep its catalogue and order requests in separate, clear views.",
    catalogue: [
      { name: "Handmade ceramic bowl", detail: "Size and finish variants · stock details", note: "Include dimensions and care instructions." },
      { name: "Woven storage basket", detail: "Colour variants · physical stock", note: "Show scale and any natural variation honestly." },
      { name: "Gift-ready home set", detail: "Product bundle details", note: "List exactly which physical items are included." },
    ],
    whatsappTitle: "Order requests without a detached checkout.",
    whatsappDescription:
      "Your team receives the request through WhatsApp and handles the sale directly. BEEVO does not become the seller of record for your customer's payment.",
    whatsappSteps: [
      { title: "Customer reviews the catalogue", body: "Product details and variants help the customer identify the request." },
      { title: "Request reaches your team", body: "The order request is handed off through WhatsApp for your follow-up." },
      { title: "Your team confirms", body: "Confirm stock, price, payment, delivery, and fulfilment directly with the customer." },
    ],
    featuresTitle: "The operational basics, without extra promises.",
    features: [
      { title: "One independent store", body: "Keep your brand and catalogue together rather than joining a shared marketplace." },
      { title: "Catalogue and stock details", body: "Maintain product information and variant availability in one place." },
      { title: "Order request management", body: "Keep seller-side requests organised while the customer conversation stays on WhatsApp." },
      { title: "Basic insights and brand controls", body: "Review store activity and control your seller-facing details without invented reporting claims." },
    ],
    gettingStartedTitle: "A measured way to launch.",
    gettingStarted: [
      "Create your account and set up one store for your physical-goods business.",
      "Start with a focused catalogue and accurate product, variant, and stock information.",
      "Choose a fixed paid term and complete account, verification, and publishing eligibility steps.",
      "Share your store URL with existing customers and partners.",
      "Use WhatsApp for each order request and handle product payment and fulfilment directly.",
    ],
    faqs: [
      { question: "Can multiple team members manage the store?", answer: "The public brief does not specify a team-permission model. Confirm the available account controls during onboarding rather than assuming them." },
      { question: "Does BEEVO handle courier tracking?", answer: "No. You and your customer arrange delivery and tracking directly; BEEVO does not provide courier integrations." },
      { question: "Can I use BEEVO for service bookings?", answer: "No. BEEVO is for physical products only, not service booking or hybrid offerings." },
      { question: "What does the subscription cover?", answer: "It covers the BEEVO store builder features listed on the pricing page. It does not cover your customers' product payments or fulfilment." },
    ],
  },
];

export function getUseCase(slug: string) {
  return useCases.find((useCase) => useCase.slug === slug);
}
