export type FaqItem = {
  id: string;
  question: string;
  answer: string;
  link?: { href: string; label: string };
};

export type FaqGroup = {
  id: string;
  title: string;
  items: FaqItem[];
};

export const faqGroups: FaqGroup[] = [
  {
    id: "getting-started",
    title: "Getting started",
    items: [
      {
        id: "what-is-beevo",
        question: "What is BEEVO?",
        answer:
          "BEEVO is a SaaS store builder for Indian physical-product sellers. You get one independent online store for your catalogue, and customers send an order request that continues to you through WhatsApp. BEEVO is not a marketplace.",
        link: { href: "/how-it-works", label: "See the full journey" },
      },
      {
        id: "free-plan",
        question: "Is there a free plan or free trial?",
        answer:
          "No. BEEVO has three fixed one-time subscription terms: ₹299 for 1 month, ₹799 for 3 months, and ₹2,499 for 12 months. There is no free plan or free trial. Every term includes the same product features.",
        link: { href: "/pricing", label: "Compare the three terms" },
      },
      {
        id: "start-selling",
        question: "What do I need to start selling?",
        answer:
          "Start by creating an account and setting up one store. Add physical products, choose a paid term, complete the account and store eligibility steps, then share your store link. Email and activation details are verified in the secure application flow; this marketing site does not create an account for you.",
        link: { href: "/signup", label: "Go to Start selling" },
      },
    ],
  },
  {
    id: "products",
    title: "Products and catalogue",
    items: [
      {
        id: "physical-only",
        question: "Can I sell digital products on BEEVO?",
        answer:
          "No. BEEVO is designed for physical products only. Do not use it for downloadable files, courses, digital subscriptions, service booking, or hybrid product listings.",
        link: { href: "/acceptable-use", label: "Read acceptable use" },
      },
      {
        id: "variants-stock",
        question: "Can I show size, colour, and stock details?",
        answer:
          "Yes. The product model supports physical-product variants and stock details so customers can understand the options before they send a request. You remain responsible for keeping those details accurate.",
        link: { href: "/features", label: "Explore catalogue features" },
      },
      {
        id: "independent-store",
        question: "Is BEEVO a marketplace where multiple sellers appear together?",
        answer:
          "No. Each seller owns one independent store. BEEVO does not combine your catalogue with other sellers or act as a marketplace for your customers.",
        link: { href: "/about", label: "Read our product philosophy" },
      },
    ],
  },
  {
    id: "orders-whatsapp",
    title: "Orders and WhatsApp",
    items: [
      {
        id: "order-request",
        question: "How does a customer place an order request?",
        answer:
          "The customer reviews your physical-product catalogue and selects the options they want. The store hands the request off to you through WhatsApp so you can confirm the item, price, delivery details, and payment directly with the customer.",
        link: { href: "/how-it-works", label: "Follow an order request" },
      },
      {
        id: "customer-payment",
        question: "Does BEEVO collect payment from my customers?",
        answer:
          "No. BEEVO does not collect seller-customer order payments. You arrange product payment with your customer directly. Razorpay is only for BEEVO's own subscription payments.",
        link: { href: "/refund-policy", label: "Read the payment boundary" },
      },
      {
        id: "delivery-confirmation",
        question: "Does a WhatsApp handoff confirm delivery or payment?",
        answer:
          "No. A handoff is a conversation, not a delivery confirmation, courier tracking event, or proof of payment. You and your customer are responsible for confirming those details separately.",
        link: { href: "/features", label: "Read what happens and does not happen" },
      },
    ],
  },
  {
    id: "plans-payments",
    title: "Plans and payments",
    items: [
      {
        id: "plan-prices",
        question: "How much does BEEVO cost?",
        answer:
          "The fixed terms are ₹299 for 1 month, ₹799 for 3 months, and ₹2,499 for 12 months. These prices cover BEEVO's subscription only, not your customers' product orders. All terms have the same features.",
        link: { href: "/pricing", label: "See pricing details" },
      },
      {
        id: "renewal",
        question: "Does my plan renew automatically?",
        answer:
          "No. Renewal is manual. You choose whether to continue before your current term expires. BEEVO does not promise automatic recurring billing for these fixed terms.",
        link: { href: "/refund-policy", label: "Read renewal and refund information" },
      },
      {
        id: "razorpay",
        question: "What is Razorpay used for?",
        answer:
          "Razorpay is reserved exclusively for BEEVO subscription payments in the secure checkout flow. It is not a payment gateway for your customers' product orders. The final plan amount must come from BEEVO's server-owned configuration.",
        link: { href: "/pricing", label: "Understand plan payments" },
      },
    ],
  },
  {
    id: "store-management",
    title: "Store management",
    items: [
      {
        id: "brand-details",
        question: "Can I control my store's brand details?",
        answer:
          "Yes. Your store settings let you control the seller-facing brand details and catalogue presentation. You are responsible for accurate product information and lawful content.",
        link: { href: "/features", label: "See store controls" },
      },
      {
        id: "insights",
        question: "What basic insights are available?",
        answer:
          "The product includes basic store insights to help you understand catalogue activity. These are not a promise of sales, traffic, revenue, or customer behaviour that BEEVO does not measure.",
        link: { href: "/features", label: "Explore insights" },
      },
      {
        id: "store-link",
        question: "How do customers find my store?",
        answer:
          "After the account, plan, and publishing eligibility steps are complete, you can share your independent store URL through the channels you already use, including Instagram and WhatsApp.",
        link: { href: "/how-it-works", label: "See publishing steps" },
      },
    ],
  },
  {
    id: "account-security",
    title: "Account and security",
    items: [
      {
        id: "email-verification",
        question: "Why is email verification part of onboarding?",
        answer:
          "Email verification helps confirm that the account contact details are reachable before store activation. Verification happens in the secure application flow; this public site does not send or fake verification emails.",
        link: { href: "/how-it-works", label: "Review onboarding" },
      },
      {
        id: "account-closure",
        question: "Can I close my account?",
        answer:
          "Account closure and any remaining term or data questions should be handled through the account controls and support process. Contact BEEVO if you need help; do not assume a closure cancels a product order or a customer conversation.",
        link: { href: "/terms", label: "Read account terms" },
      },
      {
        id: "contact-support",
        question: "How can I get help?",
        answer:
          "Use the contact page or email BEEVO directly. The contact form only shows a success state after a real server accepts the message; if the integration is unavailable, use the provided email address instead.",
        link: { href: "/contact", label: "Open contact options" },
      },
    ],
  },
];

export const journeySteps = [
  {
    number: "01",
    title: "Create your account",
    description: "Start at /signup. The account integration will collect only the details needed to identify your seller account.",
  },
  {
    number: "02",
    title: "Verify your email",
    description: "Confirm the email address through the real verification flow before moving to store setup.",
  },
  {
    number: "03",
    title: "Set up one store",
    description: "Add your seller-facing brand details and create one independent store for your physical products.",
  },
  {
    number: "04",
    title: "Choose a paid term",
    description: "Select ₹299 for 1 month, ₹799 for 3 months, or ₹2,499 for 12 months. Payment is for BEEVO's subscription only.",
  },
  {
    number: "05",
    title: "Add physical products",
    description: "Add photographs, descriptions, prices, size or colour variants, and accurate stock details.",
  },
  {
    number: "06",
    title: "Check publishing eligibility",
    description: "Complete account, verification, plan, and store requirements before your store link is ready to share.",
  },
  {
    number: "07",
    title: "Share your store URL",
    description: "Send your independent store link through the channels you already use, including Instagram and WhatsApp.",
  },
  {
    number: "08",
    title: "Receive order requests",
    description: "A customer request continues to you on WhatsApp. Confirm product payment, delivery, and fulfilment directly.",
  },
] as const;

export const featureGroups = [
  {
    id: "launch",
    title: "Launch a branded store",
    description: "Give your physical catalogue a dedicated home with seller-controlled brand details and a shareable independent store link.",
    points: ["One store per seller", "Your own brand presentation", "A link you can share"],
  },
  {
    id: "catalogue",
    title: "Add and manage physical products",
    description: "Present products with clear photographs, descriptions, prices, and the details customers need before asking a question.",
    points: ["Physical products only", "Catalogue management", "Accurate product information"],
  },
  {
    id: "variants",
    title: "Configure variants and stock",
    description: "Show size and colour options and keep stock details visible so a customer knows what is being requested.",
    points: ["Size and colour variants", "Variant-level stock details", "Seller-maintained accuracy"],
  },
  {
    id: "handoff",
    title: "Collect customer order requests",
    description: "Hand the request to you through WhatsApp. The conversation is where you confirm the order and arrange product payment.",
    points: ["WhatsApp handoff", "No BEEVO customer payment", "No delivery confirmation implied"],
  },
  {
    id: "orders",
    title: "Manage order requests",
    description: "Keep track of the requests you receive and manage your seller-side follow-up without presenting the handoff as a payment gateway.",
    points: ["Order request management", "Seller-controlled follow-up", "Clear responsibility boundaries"],
  },
  {
    id: "insights",
    title: "View basic store insights",
    description: "Use basic insights to understand store activity while keeping the limits of the data clear.",
    points: ["Basic store insights", "No invented sales metrics", "Useful context for your catalogue"],
  },
] as const;
