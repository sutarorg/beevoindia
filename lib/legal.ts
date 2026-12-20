export type LegalSection = {
  id: string;
  title: string;
  paragraphs: string[];
  bullets?: string[];
};

export type LegalDocument = {
  slug: string;
  title: string;
  shortTitle: string;
  description: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
};

const support = "tejassutar.business@gmail.com";

export const legalDocuments: LegalDocument[] = [
  {
    slug: "terms",
    title: "Terms of use",
    shortTitle: "Terms",
    description: "The terms that explain BEEVO's independent-store service, subscriptions, seller responsibilities, and order-request boundary.",
    updated: "20 December 2026",
    intro:
      "These terms explain how BEEVO provides its online store builder to sellers and how customers interact with an independent seller store. They are written for the BEEVO service at https://beevo.in.",
    sections: [
      {
        id: "service-scope",
        title: "The service and its scope",
        paragraphs: [
          "BEEVO is a software-as-a-service store builder for Indian small businesses, independent sellers, creators, and Instagram sellers. Each seller owns one independent online store. BEEVO is not a marketplace and does not bring multiple sellers' catalogues together as a shared shopping platform.",
          "The service is intended for physical products only. It is not intended for digital products, downloadable files, courses, service booking, hybrid offerings, or any other non-physical catalogue. Sellers must use the service lawfully and keep their product information accurate.",
        ],
      },
      {
        id: "accounts",
        title: "Accounts, verification, and eligibility",
        paragraphs: [
          "You must provide accurate account information and complete the account and email-verification steps made available by the service. A store may be activated only after the applicable account, verification, plan, and store eligibility requirements have been completed.",
          "You are responsible for keeping your login credentials confidential and for activity performed through your account. Contact BEEVO promptly if you believe your account has been accessed without permission. This marketing website does not itself create accounts or send verification emails.",
        ],
      },
      {
        id: "subscriptions",
        title: "Fixed subscription terms and renewal",
        paragraphs: [
          "BEEVO offers three fixed one-time subscription terms: ₹299 for 1 month, ₹799 for 3 months, and ₹2,499 for 12 months. There is no free plan or free trial. Every term includes the same product features described on the pricing page.",
          "Renewal is manual. Choosing a term does not mean that BEEVO promises automatic recurring billing. The final amount and term for a checkout must come from BEEVO's server-owned plan configuration, not from a price supplied by a browser.",
        ],
        bullets: [
          "The subscription covers access to BEEVO's store builder features.",
          "It does not cover a customer's product payment, delivery, or fulfilment.",
          "Razorpay is used only for BEEVO subscription payments during the checkout integration.",
        ],
      },
      {
        id: "order-requests",
        title: "Order requests and customer payments",
        paragraphs: [
          "A customer can review a seller's physical-product catalogue and send an order request. The request is handed off to the seller through WhatsApp so the seller can confirm the items, variants, price, payment, delivery, and fulfilment directly with the customer.",
          "BEEVO does not collect seller-customer order payments. A WhatsApp handoff is not a delivery confirmation, courier tracking event, proof of payment, or guarantee that an order will be completed. Sellers and customers are responsible for those arrangements separately.",
        ],
      },
      {
        id: "seller-responsibilities",
        title: "Seller responsibilities",
        paragraphs: [
          "Each seller is responsible for the products, content, pricing, stock information, customer communications, fulfilment, and lawful operation of its independent store. This includes accurate descriptions, photographs, variants, prices, and any applicable product information needed for a customer to make an informed decision.",
          "Sellers must not use BEEVO to mislead customers, infringe intellectual property, offer prohibited goods, engage in unfair trade practices, or process customer payments through BEEVO. Applicable consumer-protection and other Indian laws remain relevant to the seller's business.",
        ],
        bullets: [
          "Keep product and stock details current.",
          "Use accurate and lawful product content.",
          "Confirm product payment and delivery directly with the customer.",
          "Provide clear return, refund, exchange, warranty, and delivery information where applicable.",
        ],
      },
      {
        id: "acceptable-use",
        title: "Acceptable use and account closure",
        paragraphs: [
          "Sellers must follow the Acceptable Use policy and must not interfere with the service, attempt unauthorised access, upload malicious content, impersonate another person or business, or use the service to facilitate fraud or harm.",
          "BEEVO may restrict or close an account when necessary to protect users or the service or when these terms are violated. Account closure does not erase a seller's separate obligations to customers or resolve a product order that has already been arranged.",
        ],
      },
      {
        id: "security",
        title: "Security and availability",
        paragraphs: [
          "No online service can guarantee uninterrupted availability or absolute security. Sellers should use strong, unique credentials and protect any devices or accounts used to manage their store. BEEVO should apply appropriate administrative and technical safeguards to the information it processes and address security incidents through its support process.",
          "If a security issue affects your account or data, contact BEEVO using the support details below and provide enough information to investigate without posting sensitive credentials publicly.",
        ],
      },
      {
        id: "intellectual-property",
        title: "Content and intellectual property",
        paragraphs: [
          "You retain responsibility for the content you submit to your store and for having the rights needed to use it. You grant BEEVO the limited permission needed to host, process, and display that content to operate the service. BEEVO's software, branding, and original site content remain protected by applicable intellectual-property laws.",
          "Do not upload content that violates another person's rights or that BEEVO is required to remove under applicable law.",
        ],
      },
      {
        id: "liability",
        title: "Disclaimers and applicable law",
        paragraphs: [
          "BEEVO provides the store-building service described on this website and does not guarantee a seller's sales, customer acquisition, product quality, delivery outcome, or a customer's payment. Nothing in these terms excludes rights or remedies that cannot lawfully be excluded.",
          "These terms are governed by the laws applicable in India, subject to any mandatory rights that apply to the parties. Questions about a specific transaction should be directed to the relevant seller and, where needed, to the appropriate consumer or legal channel.",
        ],
      },
      {
        id: "changes-contact",
        title: "Changes and contact",
        paragraphs: [
          "BEEVO may update these terms as the service or applicable requirements change. The date at the top of this page identifies the latest content update. Material changes should be presented clearly to affected users where required.",
          `Questions about these terms can be sent to ${support} or through the contact page. Please include the email address associated with your account and do not send passwords or full payment-card details.`,
        ],
      },
    ],
  },
  {
    slug: "privacy",
    title: "Privacy policy",
    shortTitle: "Privacy",
    description: "How BEEVO explains the collection, use, safeguarding, and rights connected with contact, account, store, and order-request information.",
    updated: "20 December 2026",
    intro:
      "This privacy policy explains the categories of personal information BEEVO may process when you use its public website, contact the team, create an account, manage a store, or use the order-request handoff. It also explains the Indian DPDP context as of the update date.",
    sections: [
      {
        id: "information-we-handle",
        title: "Information we may handle",
        paragraphs: [
          "The information involved depends on the feature you use. It may include your name, email address, account credentials or verification details, store and brand information, physical-product catalogue content, and the contact details a customer chooses to share with a seller.",
          "If the secure contact form is connected, it may process the name, email address, subject category, and message you submit. Payment-card details are handled by the payment provider during BEEVO subscription checkout and should not be sent to BEEVO through the contact form.",
        ],
        bullets: [
          "Contact and account details you choose to provide.",
          "Store, product, variant, and order-request information.",
          "Technical information needed to secure and operate the service, where applicable.",
          "Communications you send to BEEVO support.",
        ],
      },
      {
        id: "purposes",
        title: "Why information is used",
        paragraphs: [
          "BEEVO may use personal information to provide and secure the store builder, verify accounts, process BEEVO subscription payments, respond to support requests, maintain seller stores, and communicate about the service. Customer order-request information is used to hand the request to the seller through WhatsApp.",
          "BEEVO does not use the contact form to collect product payments. Sellers remain responsible for the information they collect about their own customers and for their own privacy notices and consent processes.",
        ],
      },
      {
        id: "legal-basis-consent",
        title: "Consent and other lawful bases",
        paragraphs: [
          "Where consent is the applicable basis, BEEVO will seek a clear and informed choice for the specific purpose. A visitor can withdraw consent where the law provides that right, subject to any continuing legal obligation or legitimate basis that applies.",
          "BEEVO should process personal data only for identified purposes, limit collection to what is needed, keep information accurate, and apply appropriate security and retention controls. Sellers should not add customers to marketing lists or WhatsApp groups without the required permission.",
        ],
      },
      {
        id: "service-providers",
        title: "Service providers and handovers",
        paragraphs: [
          "BEEVO may use service providers to host the application, process BEEVO subscription payments through Razorpay, deliver transactional email, or provide other operational infrastructure. The applicable provider's terms and privacy practices govern its own processing.",
          "WhatsApp is used for the seller-customer handoff described in the product. BEEVO does not control the seller's separate WhatsApp account or the seller's own obligations to customers. Do not include unnecessary sensitive personal information in a store, order request, or support message.",
        ],
      },
      {
        id: "dpdp-commencement",
        title: "Indian DPDP Act and phased commencement",
        paragraphs: [
          "The Digital Personal Data Protection Act, 2023 and the Digital Personal Data Protection Rules, 2025 are implemented in phases. The Gazette notification dated 13 November 2025 provides for initial provisions on publication, Consent Manager provisions after one year, and the remaining listed provisions after eighteen months.",
          "As of 20 December 2026, the Consent Manager registration phase has begun following the 13 November 2026 commencement, while other key provisions are scheduled for 13 May 2027 according to the Press Information Bureau release dated 14 November 2026. BEEVO should review the official MeitY and Gazette materials at release rather than treating every obligation as already operative.",
        ],
      },
      {
        id: "rights",
        title: "Your privacy rights",
        paragraphs: [
          "Subject to applicable law and verification requirements, you may ask to access, correct, update, or erase personal information, withdraw consent, or raise a grievance about its processing. Some rights may be subject to exceptions or to the staged commencement of the DPDP framework.",
          `To make a privacy request, email ${support}. Include enough information to identify the request but do not send passwords, full payment-card details, or identity documents unless a verified secure process specifically requires them.`,
        ],
      },
      {
        id: "retention-security",
        title: "Retention and security",
        paragraphs: [
          "BEEVO should retain personal information only for as long as needed for the purpose for which it was collected, to meet legal obligations, resolve disputes, and enforce applicable agreements. Retention periods should be reviewed as account, support, payment, and store records change.",
          "Reasonable safeguards should be applied to personal information, including access controls and secure service providers. No online system can guarantee absolute security. Sellers should protect their own devices, credentials, and customer information.",
        ],
      },
      {
        id: "cookies-analytics",
        title: "Cookies and analytics",
        paragraphs: [
          "This frontend marketing phase does not enable analytics or advertising cookies. If analytics is introduced later, BEEVO will provide a clear choice, explain the data collected and retention, and provide a way to withdraw consent where required.",
          "Essential technical storage may still be used to secure and operate a feature. You can control cookies through your browser, although blocking essential storage may affect some functionality.",
        ],
      },
      {
        id: "children-transfers-updates",
        title: "Children, transfers, and policy updates",
        paragraphs: [
          "The BEEVO service is intended for businesses and is not directed to children. BEEVO should not knowingly collect children's personal data except where a lawful basis and any required parental or guardian permission apply.",
          "If personal information is transferred outside India or to another jurisdiction, BEEVO should follow applicable restrictions and safeguards. This policy may be updated as the service develops; the date above shows the latest content update.",
        ],
      },
      {
        id: "contact-privacy",
        title: "Privacy contact",
        paragraphs: [
          `For privacy questions or requests, contact BEEVO at ${support} or use the contact page. Please include enough information to identify your request and avoid sending sensitive credentials or full payment details.`,
        ],
      },
    ],
  },
  {
    slug: "refund-policy",
    title: "Refund and cancellation policy",
    shortTitle: "Refunds",
    description: "Clear information about BEEVO subscription payments, manual renewal, and the separation of seller-customer refunds.",
    updated: "20 December 2026",
    intro:
      "This policy explains refunds and cancellations for BEEVO's own subscription. Product payments made between a seller and a customer are a separate arrangement and are not collected by BEEVO.",
    sections: [
      {
        id: "subscription-payments",
        title: "BEEVO subscription payments",
        paragraphs: [
          "BEEVO subscription payments are handled through Razorpay in the secure checkout flow. The available fixed terms are ₹299 for 1 month, ₹799 for 3 months, and ₹2,499 for 12 months. There is no free plan or free trial.",
          "The final amount, term, and transaction must be verified from BEEVO's server-owned plan configuration and the payment provider's transaction record. A browser-supplied price is not authoritative.",
        ],
      },
      {
        id: "renewal-cancellation",
        title: "Manual renewal and cancellation",
        paragraphs: [
          "Renewal is manual. A seller chooses whether to purchase another fixed term; BEEVO does not promise automatic recurring billing for these terms. Cancelling an account or stopping before renewal does not automatically reverse a payment that has already been completed.",
          "If you want to discuss cancellation or a refund for a BEEVO subscription, contact support with the email address associated with the account and the transaction reference. Do not send full payment-card details.",
        ],
      },
      {
        id: "refund-requests",
        title: "Requesting a subscription refund",
        paragraphs: [
          "Refund eligibility, amount, and timing will be assessed under the applicable terms, the transaction record, and applicable law. This page does not invent a universal refund deadline or guarantee a refund in every circumstance.",
          `Contact ${support} or use the contact page. Include the account email and Razorpay transaction reference if available. BEEVO will use the verified record to review the request and communicate the outcome through the support channel.`,
        ],
      },
      {
        id: "provider-terms",
        title: "Razorpay and payment-provider records",
        paragraphs: [
          "Razorpay processes BEEVO subscription payments only. Its checkout, transaction status, and provider records are relevant to a subscription payment question. Razorpay is not the seller's product payment gateway and does not handle a customer's product order payment through BEEVO.",
          "If a payment appears pending, failed, or duplicated, contact support with the transaction reference and the account email. Do not attempt multiple payments until the status has been checked.",
        ],
      },
      {
        id: "product-refunds",
        title: "Seller-customer product refunds",
        paragraphs: [
          "Refunds, returns, exchanges, and cancellation of a physical-product order are handled directly between the seller and the customer. BEEVO does not collect the product payment and therefore does not issue that refund on the seller's behalf.",
          "Sellers should provide clear return, refund, exchange, warranty, delivery, and any return-shipping information where applicable and follow applicable consumer-protection requirements.",
        ],
      },
      {
        id: "account-closure-data",
        title: "Account closure and related records",
        paragraphs: [
          "Closing a BEEVO account does not by itself cancel a customer order, resolve a product refund, or reverse a completed subscription payment. Account and transaction records may need to be retained for support, legal, accounting, or dispute purposes as applicable.",
          "If you have questions about both an account and a product order, identify them separately in your message so the right party can respond.",
        ],
      },
      {
        id: "contact-refunds",
        title: "Support contact",
        paragraphs: [
          `For a BEEVO subscription refund or cancellation question, email ${support} or use the contact page. Please do not include passwords, full card numbers, or unnecessary customer personal information.`,
        ],
      },
    ],
  },
  {
    slug: "acceptable-use",
    title: "Acceptable use policy",
    shortTitle: "Acceptable use",
    description: "The rules for lawful physical-product catalogues, customer communication, account security, and responsible use of BEEVO.",
    updated: "20 December 2026",
    intro:
      "This policy sets out the standards for using BEEVO's independent store builder. It applies to sellers, their store content, and anyone using a BEEVO-created store link.",
    sections: [
      {
        id: "physical-products-only",
        title: "Physical products only",
        paragraphs: [
          "BEEVO stores are for physical products only. Digital products, downloadable files, courses, digital subscriptions, service bookings, and hybrid offerings are not permitted. A physical product may not be used as a disguise for a digital or service-only offering.",
          "Each seller operates one independent store. BEEVO is not a marketplace and must not be represented as one.",
        ],
      },
      {
        id: "lawful-accurate-content",
        title: "Lawful and accurate content",
        paragraphs: [
          "Sellers must provide accurate, lawful product information and must have the rights needed to use photographs, descriptions, branding, and other content. Product claims must reflect the actual physical item and its known characteristics.",
          "Do not use misleading prices, fake scarcity, fabricated reviews, invented customer stories, impersonation, or content that infringes intellectual-property, consumer-protection, or other applicable laws.",
        ],
      },
      {
        id: "prohibited-products-content",
        title: "Prohibited products and content",
        paragraphs: [
          "Do not offer or promote goods or content that are unlawful, harmful, counterfeit, deceptive, or otherwise prohibited under applicable law. This includes content that facilitates fraud, exploitation, harassment, or unauthorised access.",
          "BEEVO may remove content or restrict an account where necessary to protect users, comply with law, or protect the service.",
        ],
      },
      {
        id: "customer-communication",
        title: "Customer communication and WhatsApp",
        paragraphs: [
          "Use WhatsApp handoffs respectfully and only where you have the required contact details and permission. Do not add people to groups without consent, send unsolicited marketing, or ignore an opt-out request. Follow WhatsApp's current business policy and applicable law.",
          "Confirm product details, payment, delivery, and fulfilment directly with the customer. Do not imply that BEEVO collects product payments or confirms delivery.",
        ],
      },
      {
        id: "account-security",
        title: "Account security and authorised use",
        paragraphs: [
          "Use a strong, unique password and protect verification codes and account access. Do not share credentials, attempt to bypass security controls, probe the service, introduce malicious code, or interfere with other users.",
          "Notify BEEVO promptly if you suspect unauthorised access or a security incident. Do not post sensitive credentials in a public store or support message.",
        ],
      },
      {
        id: "seller-responsibility",
        title: "Seller and customer responsibilities",
        paragraphs: [
          "Sellers remain responsible for their products, fulfilment, customer communications, stock accuracy, and applicable consumer disclosures. Customers remain responsible for providing accurate request details and following the seller's clearly stated arrangements.",
          "A store link or order request does not transfer responsibility for a product sale to BEEVO.",
        ],
      },
      {
        id: "enforcement",
        title: "Enforcement and account closure",
        paragraphs: [
          "Depending on the circumstances, BEEVO may remove content, limit access, suspend a store, or close an account to protect users or comply with law. Where practical, BEEVO will explain the issue and provide a support route for review.",
          "Account closure does not resolve separate obligations to customers or reverse a completed subscription payment. Those matters should be handled through the relevant support and refund processes.",
        ],
      },
      {
        id: "report-contact",
        title: "Reporting a concern",
        paragraphs: [
          `To report unlawful content, a security concern, or another acceptable-use issue, email ${support} or use the contact page. Include the store URL and a short description of the issue, but do not include passwords, full payment-card details, or unnecessary personal information.`,
        ],
      },
    ],
  },
];

export function getLegalDocument(slug: string) {
  return legalDocuments.find((document) => document.slug === slug);
}
