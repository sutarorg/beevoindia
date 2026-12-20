import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight,
  BarChart3,
  Check,
  CircleCheck,
  Layers,
  Link2,
  MessageCircle,
  Package,
  Settings,
  Store,
} from "lucide-react";
import { articlePlainText, articles } from "@/lib/blog";
import { readingTime } from "@/lib/utils";
import { ButtonLink } from "./ui";

const processSteps = [
  { icon: Store, title: "Create your store", body: "Set up one independent physical-product storefront." },
  { icon: Package, title: "Add your products", body: "Add photographs, categories, options, and variants." },
  { icon: ArrowUpRight, title: "Share your store link", body: "Put the link in your bio, posts, and status." },
  { icon: MessageCircle, title: "Receive order requests", body: "A customer request continues on WhatsApp for you to confirm." },
] as const;

const features = [
  { icon: Store, title: "Store creation", body: "Create your own storefront with your business name, logo, and WhatsApp number.", href: "/features#launch" },
  { icon: MessageCircle, title: "WhatsApp order handoff", body: "A customer request continues into a WhatsApp conversation for you to confirm.", href: "/features#handoff" },
  { icon: Package, title: "Product catalogue", body: "Organise physical products with clear photographs, descriptions, and prices.", href: "/features#catalogue" },
  { icon: Settings, title: "Options & variants", body: "Sizes, colours, and more — each variant can have its own price and stock detail.", href: "/features#variants" },
  { icon: Layers, title: "Order management", body: "See requests in one list instead of hunting through chat history.", href: "/features#orders" },
  { icon: BarChart3, title: "Store analytics", body: "Basic store insights with clear limits — no invented sales or traffic metrics.", href: "/features#insights" },
] as const;

const sampleProducts = [
  { image: "/images/clothes.avif", name: "Handloom Kurta", detail: "Cotton · 3 colours", price: "₹899", lineTotal: "₹899", width: 1817, height: 2272, quantity: "× 1" },
  { image: "/images/jewellery.avif", name: "Pearl Necklace Set", detail: "Gold-plated", price: "₹1,499", lineTotal: "₹1,499", width: 1817, height: 2272, quantity: "× 1" },
  { image: "/images/small-business.avif", name: "Festive Dress", detail: "New arrival", price: "₹1,299", lineTotal: "₹2,598", width: 2336, height: 1752, quantity: "× 2" },
] as const;

const showcaseRows = [
  {
    icon: Store,
    title: "Your own online storefront",
    body: "Not a marketplace listing — your store, your URL, and your customers. BEEVO has one default storefront direction, so every store stays fast, clean, and consistent.",
    href: "/features#launch",
    link: "See the storefront",
  },
  {
    icon: Settings,
    title: "Flexible products and variants",
    body: "Define options like size and colour, then variants for each combination. A kurta in M and L can have different prices and stock levels.",
    href: "/features#variants",
    link: "See variants in action",
  },
  {
    icon: MessageCircle,
    title: "Order requests handed to WhatsApp",
    body: "The customer reviews the order summary and opens WhatsApp. You confirm the details and arrange product payment directly with the customer.",
    href: "/features#handoff",
    link: "How ordering works",
  },
] as const;

function RefEyebrow({ children, dark = false }: { children: React.ReactNode; dark?: boolean }) {
  return <span className={dark ? "ref-eyebrow ref-eyebrow-dark" : "ref-eyebrow"}><CircleCheck size={12} aria-hidden="true" />{children}</span>;
}

function RefHeading({ eyebrow, title, description, dark = false }: { eyebrow: string; title: string; description?: string; dark?: boolean }) {
  return (
    <div className="ref-section-heading ref-section-heading-center">
      <RefEyebrow dark={dark}>{eyebrow}</RefEyebrow>
      <h2>{title}</h2>
      {description ? <p>{description}</p> : null}
    </div>
  );
}

function RefTextLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="ref-text-link">{children}<ArrowUpRight size={15} aria-hidden="true" /></Link>;
}

function BrowserBar({ url }: { url: string }) {
  return <div className="ref-browser-bar"><span className="ref-browser-dots" aria-hidden="true">● ● ●</span><span className="ref-browser-url"><Link2 size={11} aria-hidden="true" />{url}</span></div>;
}

function StorefrontVisual() {
  return (
    <div className="ref-browser" aria-label="Illustrative storefront preview">
      <BrowserBar url="beevo.in/your-store" />
      <div className="ref-browser-body">
        <div className="ref-visual-store-head"><span><Store size={17} aria-hidden="true" />Your Store</span><small>Catalogue · WhatsApp orders</small></div>
        <div className="ref-store-banner"><div><span>YOUR INDEPENDENT STORE</span><strong>Your store. Your link.</strong></div><span className="ref-store-banner-icon"><Store size={21} aria-hidden="true" /></span></div>
        <div className="ref-visual-product-grid">
          {sampleProducts.map((product) => (
            <div className="ref-visual-product" key={product.name}>
              <div className="ref-visual-product-image">
                <Image src={product.image} alt="" width={product.width} height={product.height} sizes="(max-width: 767px) 30vw, 18vw" />
                <span>Available</span>
              </div>
              <strong>{product.name}</strong><span>{product.detail}</span><b>{product.price}</b>
            </div>
          ))}
        </div>
        <p className="ref-visual-note">Illustrative products · not a live seller store</p>
      </div>
    </div>
  );
}

function VariantVisual() {
  return (
    <div className="ref-browser" aria-label="Illustrative product variant preview">
      <BrowserBar url="beevo.in/your-store/products/kurta" />
      <div className="ref-browser-body ref-variant-body">
        <div className="ref-visual-store-head"><span><Package size={17} aria-hidden="true" />Handloom Kurta</span><small>Size & colour variants</small></div>
        <div className="ref-variant-layout">
          <div className="ref-variant-product"><Image src="/images/clothes.avif" alt="" width={1817} height={2272} sizes="(max-width: 767px) 40vw, 20vw" /><span>Sample product</span></div>
          <div className="ref-variant-controls">
            <div className="ref-variant-label">Size</div>
            <div className="ref-variant-options">{["S", "M", "L", "XL"].map((size) => <span className={size === "M" ? "active" : ""} key={size}>{size}</span>)}</div>
            <div className="ref-variant-label">Colour</div>
            <div className="ref-variant-options ref-colour-options">{["Teal", "Maroon", "Mustard"].map((colour) => <span className={colour === "Teal" ? "active" : ""} key={colour}>{colour}</span>)}</div>
            <div className="ref-variant-row"><span>Variant · M · Teal</span><b>In stock</b></div>
            <div className="ref-variant-row"><span>Price</span><b>₹899</b></div>
          </div>
        </div>
        <p className="ref-visual-note">Illustrative variant data</p>
      </div>
    </div>
  );
}

function CheckoutVisual() {
  return (
    <div className="ref-browser" aria-label="Illustrative WhatsApp order summary preview">
      <BrowserBar url="beevo.in/your-store/checkout" />
      <div className="ref-browser-body ref-checkout-body">
        <div className="ref-visual-store-head"><span><MessageCircle size={17} aria-hidden="true" />Checkout</span><small>Review before WhatsApp</small></div>
        <div className="ref-checkout-items">
          {sampleProducts.map((product) => <div className="ref-checkout-row" key={product.name}><Image src={product.image} alt="" width={product.width} height={product.height} sizes="48px" /><div><strong>{product.name}</strong><span>{product.detail} · {product.quantity}</span></div><b>{product.lineTotal}</b></div>)}
        </div>
        <div className="ref-checkout-ready"><span className="ref-checkout-ready-icon"><MessageCircle size={17} aria-hidden="true" /></span><div><strong>Ready for WhatsApp</strong><span>Illustrative order request summary</span></div><CircleCheck size={18} aria-hidden="true" /></div>
        <p className="ref-visual-note">The customer confirms details in WhatsApp</p>
      </div>
    </div>
  );
}

function HeroVisual() {
  return (
    <div className="ref-hero-visual">
      <div className="ref-hero-photo">
        <Image src="/images/hero-seller.avif" alt="An Indian independent seller arranging physical clothing beside a phone" width={1817} height={2272} priority sizes="(max-width: 767px) 90vw, 45vw" />
        <span className="ref-preview-badge">Illustrative preview</span>
      </div>
      <div className="ref-floating-card ref-order-card"><span className="ref-floating-icon"><Package size={18} aria-hidden="true" /></span><div><strong>Sample order</strong><span>Kurta · Size M · ₹899</span></div></div>
      <div className="ref-floating-card ref-handoff-card"><span className="ref-floating-icon"><MessageCircle size={18} aria-hidden="true" /></span><div><strong>WhatsApp handoff</strong><span>Order request summary</span></div></div>
    </div>
  );
}

export function HomeReference() {
  return (
    <div className="home-reference">
      <section className="ref-hero">
        <div className="container ref-container ref-hero-grid">
          <div className="ref-hero-copy">
            <RefEyebrow dark>WhatsApp-first online store</RefEyebrow>
            <h1>Create your store.<br />Share the link.<br /><span>Get orders on<br />WhatsApp.</span></h1>
            <p>BEEVO gives Indian sellers their own online storefront — products, variants, and an order request that continues to you on WhatsApp. No marketplace. No customer payment collection through BEEVO.</p>
            <div className="ref-button-row">
              <ButtonLink href="/signup" variant="lime">Create your store <ArrowUpRight size={17} aria-hidden="true" /></ButtonLink>
              <ButtonLink href="/how-it-works" variant="ghost-light">See how it works</ButtonLink>
            </div>
            <div className="ref-hero-notes"><span><Check size={13} aria-hidden="true" />One independent store</span><span><Check size={13} aria-hidden="true" />Physical products only</span><span><Check size={13} aria-hidden="true" />No free trial</span></div>
          </div>
          <HeroVisual />
        </div>
      </section>

      <section className="ref-intro">
        <div className="container ref-container ref-split">
          <div className="ref-intro-media">
            <Image src="/images/clothes.avif" alt="Physical clothing and accessories arranged for a catalogue" width={1817} height={2272} sizes="(max-width: 767px) 90vw, 42vw" />
            <div className="ref-intro-mini"><Image src="/images/jewellery.avif" alt="Illustrative physical jewellery" width={1817} height={2272} /></div>
            <span className="ref-media-note">Illustrative products</span>
          </div>
          <div className="ref-intro-copy">
            <RefEyebrow>Built for WhatsApp selling</RefEyebrow>
            <h2>Bridging the gap between your shop and your customer’s WhatsApp</h2>
            <p>Customers already message you on WhatsApp. BEEVO turns that conversation into a proper store: a catalogue they can browse, options they can choose, and an order request you can confirm — without losing the conversation.</p>
            <div className="ref-intro-points">
              <div><span><ArrowUpRight size={17} aria-hidden="true" /></span><div><strong>One store link</strong><small>Your independent store URL</small></div></div>
              <div><span><MessageCircle size={17} aria-hidden="true" /></span><div><strong>WhatsApp orders</strong><small>Request summary for confirmation</small></div></div>
            </div>
            <ButtonLink href="/features" variant="lime">Explore features <ArrowUpRight size={16} aria-hidden="true" /></ButtonLink>
          </div>
        </div>
      </section>

      <section className="ref-process">
        <div className="container ref-container">
          <RefHeading eyebrow="How it works" title="From store setup to first request in four steps" />
          <ol className="ref-process-grid">
            {processSteps.map((step, index) => {
              const Icon = step.icon;
              return <li className="ref-process-step" key={step.title}><span className="ref-step-label">Step {String(index + 1).padStart(2, "0")}</span><span className={index === 2 ? "ref-step-icon active" : "ref-step-icon"}><Icon size={21} aria-hidden="true" /></span><h3>{step.title}</h3><p>{step.body}</p></li>;
            })}
          </ol>
        </div>
      </section>

      <section className="ref-features" id="features">
        <div className="container ref-container">
          <RefHeading eyebrow="Everything you need to sell" title="Explore our powerful features" description="Real capabilities, described honestly. No feature is listed here unless it is part of the BEEVO product plan." />
          <div className="ref-feature-grid">
            {features.map((feature, index) => {
              const Icon = feature.icon;
              return <Link href={feature.href} className={index === 1 ? "ref-feature-card ref-feature-card-dark" : "ref-feature-card"} key={feature.title}><span className="ref-feature-icon"><Icon size={21} aria-hidden="true" /></span><h3>{feature.title}</h3><p>{feature.body}</p><div className="ref-feature-footer"><span>{String(index + 1).padStart(2, "0")}</span><ArrowUpRight size={16} aria-hidden="true" /></div></Link>;
            })}
          </div>
        </div>
      </section>

      <section className="ref-showcase" id="product-demo">
        <div className="container ref-container">
          <RefHeading dark eyebrow="Product stories" title="One store. Every part of selling." description="Illustrative UI previews for the product direction — not customer screenshots or live store data." />
          <div className="ref-showcase-list">
            {showcaseRows.map((row, index) => {
              const Icon = row.icon;
              return <article className="ref-showcase-row" key={row.title}><div className="ref-showcase-copy"><span className="ref-feature-icon"><Icon size={22} aria-hidden="true" /></span><h3>{row.title}</h3><p>{row.body}</p><RefTextLink href={row.href}>{row.link}</RefTextLink></div><div className="ref-showcase-visual">{index === 0 ? <StorefrontVisual /> : index === 1 ? <VariantVisual /> : <CheckoutVisual />}</div></article>;
            })}
          </div>
          <div className="ref-plan-strip"><span><Check size={13} aria-hidden="true" />Same features on every plan</span><span><Check size={13} aria-hidden="true" />₹299 / ₹799 / ₹2,499 — no free trial</span><span><Check size={13} aria-hidden="true" />Manual renewal</span></div>
          <div className="ref-button-row ref-showcase-actions"><ButtonLink href="/pricing" variant="lime">See pricing <ArrowUpRight size={16} aria-hidden="true" /></ButtonLink><ButtonLink href="/faq" variant="ghost-light">Read the FAQ</ButtonLink></div>
        </div>
      </section>

      <section className="ref-stories">
        <div className="container ref-container">
          <RefHeading eyebrow="Seller workflow" title="A workflow built for physical sellers." description="A clear catalogue, a shareable link, and a familiar WhatsApp handoff — without inventing a customer story." />
          <div className="ref-story-grid">
            <div className="ref-story-panel"><h3>Built for the way sellers actually work</h3><p>WhatsApp conversations, Instagram posts, and word of mouth — BEEVO keeps the catalogue clear and the conversation in one place.</p><div className="ref-icon-grid" aria-hidden="true">{[MessageCircle, Store, Package, Settings, Layers, BarChart3, CircleCheck, ArrowUpRight].map((Icon, index) => <span className={index === 2 ? "active" : ""} key={index}><Icon size={18} /></span>)}</div><p>One catalogue. One shareable link. A familiar way to close the sale.</p></div>
            <div className="ref-story-card"><span className="ref-card-label">Illustrative workflow · not a testimonial</span><h3>A clear handoff, without a hidden checkout.</h3><ol><li><span>1</span><div><strong>Catalogue details are clear</strong><p>Products, variants, prices, and stock information are visible before a request.</p></div></li><li><span>2</span><div><strong>The request continues on WhatsApp</strong><p>The customer and seller confirm the details in their own conversation.</p></div></li><li><span>3</span><div><strong>You confirm payment and delivery</strong><p>BEEVO does not collect the seller-customer product payment.</p></div></li></ol></div>
          </div>
        </div>
      </section>

      <section className="ref-resources" id="blog">
        <div className="container ref-container">
          <RefHeading eyebrow="Resources" title="Stay ahead with practical seller guides" description="Original BEEVO guides for clearer catalogues and more confident WhatsApp order requests." />
          <div className="ref-resource-grid">
            {articles.slice(0, 2).map((article) => <article className="ref-resource-card" key={article.slug}><Link href={`/blog/${article.slug}`} className="ref-resource-image" tabIndex={-1} aria-hidden="true"><Image src={article.image} alt="" width={article.imageWidth} height={article.imageHeight} sizes="(max-width: 767px) 100vw, 45vw" /><span>{article.category}</span></Link><div className="ref-resource-body"><div className="ref-resource-meta"><span>{article.category}</span><span>{readingTime(articlePlainText(article))} min read</span></div><h3><Link href={`/blog/${article.slug}`}>{article.title}</Link></h3><p>{article.description}</p><RefTextLink href={`/blog/${article.slug}`}>Read guide</RefTextLink></div></article>)}
          </div>
        </div>
      </section>

      <section className="ref-cta">
        <div className="container ref-container">
          <div className="ref-cta-panel">
            <div><RefEyebrow dark>Ready when you are</RefEyebrow><h2>Stay in touch, effortlessly.<br />Join BEEVO now.</h2><p>Create your store today and share your link tomorrow. Simple paid plans — ₹299 / 1 month, ₹799 / 3 months, ₹2,499 / 12 months.</p><div className="ref-button-row"><ButtonLink href="/signup" variant="lime">Create your store <ArrowUpRight size={16} aria-hidden="true" /></ButtonLink><ButtonLink href="/pricing" variant="ghost-light">View pricing</ButtonLink></div></div>
            <ul className="ref-cta-list"><li><CircleCheck size={18} aria-hidden="true" />One independent store per seller</li><li><CircleCheck size={18} aria-hidden="true" />Physical products only</li><li><CircleCheck size={18} aria-hidden="true" />Order requests handed off to WhatsApp</li><li><CircleCheck size={18} aria-hidden="true" />Subscription payment kept separate from customer orders</li></ul>
          </div>
        </div>
      </section>
    </div>
  );
}
