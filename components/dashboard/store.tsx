"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import { ArrowRight, Palette, Settings2, ShieldCheck, Truck } from "lucide-react";
import type { SellerStore, SellerStoreInput } from "@/lib/seller/contracts";
import { sellerUpload } from "@/lib/seller/client";
import { isSavedMediaUrl } from "@/lib/seller/media";
import { DashboardPageHeader, SellerBackLink, SellerButtonLink, SellerCheckbox, SellerEmpty, SellerError, SellerField, SellerLoading, SellerPanel, SellerSelect, SellerStatus, SellerTextArea } from "./primitives";
import { useSellerResource } from "./resource";
import { MutationNotice, SubmitButton, useSellerMutation } from "./common-client";
import { StorePreviewRenderer } from "./previews";

function emptyStore(): SellerStore {
  return { slug: "", displayName: "", description: "", logoUrl: null, announcement: "", whatsappCountryCode: "+91", whatsappNumber: "", businessEmail: "", businessPhone: "", returnsPolicy: "", termsPolicy: "", shippingPolicy: "", dispatchInfo: "", deliveryInfo: "", shippingCharges: "", publicationStatus: "draft", brand: { primaryColor: "#052e21", accentColor: "#b8f135", font: "plus-jakarta-sans" } };
}

function toInput(store: SellerStore): SellerStoreInput {
  return { slug: store.slug, displayName: store.displayName, description: store.description, logoUrl: isSavedMediaUrl(store.logoUrl) ? store.logoUrl : null, announcement: store.announcement, whatsappCountryCode: "+91", whatsappNumber: store.whatsappNumber, businessEmail: store.businessEmail, businessPhone: store.businessPhone, returnsPolicy: store.returnsPolicy, termsPolicy: store.termsPolicy, shippingPolicy: store.shippingPolicy, dispatchInfo: store.dispatchInfo, deliveryInfo: store.deliveryInfo, shippingCharges: store.shippingCharges, publicationStatus: store.publicationStatus, brand: store.brand };
}

function isStoreRecord(value: SellerStore) {
  return typeof value.slug === "string" && typeof value.displayName === "string" && typeof value.description === "string" &&
    typeof value.whatsappNumber === "string" && typeof value.businessEmail === "string" &&
    Boolean(value.brand) && typeof value.brand.primaryColor === "string" && typeof value.brand.accentColor === "string";
}

export function StoreControlCentre() {
  const resource = useSellerResource<SellerStore | null>("/api/seller/store", true);
  const store = resource.status === "success" ? resource.data : null;
  return <>
    <DashboardPageHeader eyebrow="Store" title="Store control centre" description="Manage one independent physical-product store, its bounded brand settings, policies, and seller-authored shipping information." actions={<SellerButtonLink href="/dashboard/store/preview" variant="secondary">Open shared preview</SellerButtonLink>} />
    {resource.status === "error" ? <SellerError error={resource.error} onRetry={resource.retry} /> : null}
    {resource.status === "loading" ? <SellerLoading label="Loading store control centre" /> : null}
    {store ? <SellerPanel title={store.displayName || "Store details"} description={`${store.slug ? `/${store.slug}` : "Slug not set"} · ${store.publicationStatus}`}><div className="seller-store-summary"><div><strong>{store.displayName || "Store name not set"}</strong><p>{store.description || "No description saved."}</p></div><SellerStatus tone={store.publicationStatus === "published" ? "success" : "neutral"}>{store.publicationStatus}</SellerStatus></div></SellerPanel> : resource.status === "success" ? <SellerEmpty title="No store saved yet" description="Complete store settings to create the single store owned by this seller account." action={<Link href="/dashboard/store/settings" className="seller-button seller-button-primary">Open store settings</Link>} /> : null}
    <div className="seller-control-grid">
      <Link href="/dashboard/store/branding" className="seller-control-card"><Palette size={22} aria-hidden="true" /><div><h2>Branding</h2><p>Logo, bounded colours, and the existing BEEVO font.</p></div><ArrowRight size={17} aria-hidden="true" /></Link>
      <Link href="/dashboard/store/settings" className="seller-control-card"><Settings2 size={22} aria-hidden="true" /><div><h2>Settings</h2><p>Store identity, description, and WhatsApp contact details.</p></div><ArrowRight size={17} aria-hidden="true" /></Link>
      <Link href="/dashboard/store/policies" className="seller-control-card"><ShieldCheck size={22} aria-hidden="true" /><div><h2>Policies</h2><p>Seller-authored returns and terms information.</p></div><ArrowRight size={17} aria-hidden="true" /></Link>
      <Link href="/dashboard/store/shipping" className="seller-control-card"><Truck size={22} aria-hidden="true" /><div><h2>Shipping</h2><p>Dispatch, delivery, and charges written by the seller.</p></div><ArrowRight size={17} aria-hidden="true" /></Link>
    </div>
    <SellerPanel title="Payment and handoff boundary" description="BEEVO handles seller subscriptions separately from customer order conversations."><p>Customer order requests are recorded in BEEVO and handed off to WhatsApp. BEEVO does not collect seller-customer order payments. Seller-entered payments are labelled “Seller-reported” and never presented as BEEVO-verified revenue.</p></SellerPanel>
  </>;
}

type StoreSection = "branding" | "settings" | "policies" | "shipping";
const sectionCopy: Record<StoreSection, { title: string; description: string }> = {
  branding: { title: "Branding", description: "Use the existing Plus Jakarta Sans theme. Brand colours are bounded settings, not alternative production templates." },
  settings: { title: "Store settings", description: "One seller account owns one store. Contact details support order-request handoff; they do not prove delivery or reading." },
  policies: { title: "Policies", description: "Write the returns and terms information your customers should see. Legal review remains a release requirement." },
  shipping: { title: "Shipping information", description: "Seller-authored dispatch, delivery, and charge information. No carrier integration or tracking claim is made." },
};

function StoreEditorForm({ initial, loaded, loadError, onRetry, section }: { initial: SellerStore; loaded: boolean; loadError?: string; onRetry: () => void; section: StoreSection }) {
  const [store, setStore] = useState(initial);
  const activeSection = section;
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [logoPending, setLogoPending] = useState(false);
  const [logoError, setLogoError] = useState("");
  const mutation = useSellerMutation<SellerStore>("/api/seller/store", "PUT", isStoreRecord);
  function update<K extends keyof SellerStore>(key: K, value: SellerStore[K]) { setStore((current) => ({ ...current, [key]: value })); }
  function updateBrand<K extends keyof SellerStore["brand"]>(key: K, value: SellerStore["brand"][K]) { setStore((current) => ({ ...current, brand: { ...current.brand, [key]: value } })); }
  async function save(event: FormEvent) {
    event.preventDefault();
    const result = await mutation.mutate(toInput(store));
    if (result.ok && result.data) setStore((current) => ({ ...current, ...result.data }));
  }
  async function uploadLogo() {
    if (!logoFile) { setLogoError("Choose a logo image first."); return; }
    setLogoPending(true); setLogoError("");
    const result = await sellerUpload<{ logoUrl: string }>("/api/seller/store/logo", logoFile);
    const logoUrl = result.ok ? result.data?.logoUrl : undefined;
    if (result.ok && isSavedMediaUrl(logoUrl)) { update("logoUrl", logoUrl); setLogoFile(null); setLogoPreview(null); }
    else setLogoError(result.ok ? "The media service did not return a confirmed HTTPS or root-relative logo URL. Your entries are preserved." : result.message);
    setLogoPending(false);
  }
  const copy = sectionCopy[activeSection];
  const displayedLogo = logoPreview ?? (isSavedMediaUrl(store.logoUrl) ? store.logoUrl : null);
  return <>
    <SellerBackLink href="/dashboard/store" label="Back to control centre" />
    <DashboardPageHeader eyebrow="Store" title={copy.title} description={copy.description} actions={<SellerButtonLink href="/dashboard/store/preview" variant="secondary">Preview store</SellerButtonLink>} />
    <nav className="seller-section-tabs" aria-label="Store editor sections">{(["branding", "settings", "policies", "shipping"] as StoreSection[]).map((item) => <Link key={item} href={`/dashboard/store/${item}`} className={activeSection === item ? "is-active" : ""} aria-current={activeSection === item ? "page" : undefined}>{sectionCopy[item].title}</Link>)}</nav>
    {!loaded ? <div className="seller-mutation seller-mutation-error" role="alert"><strong>No saved store data was loaded.</strong> {loadError ?? "This is an unsaved draft. The server must authorize any update; do not assume existing values were loaded."}</div> : null}
    {loadError ? <button type="button" className="seller-button seller-button-secondary" onClick={onRetry}>Retry loading saved store</button> : null}
    <form onSubmit={save} className="seller-editor-form"><SellerPanel title={copy.title} description={copy.description}>
      {activeSection === "branding" ? <div className="seller-form-grid"><div><label className="seller-file-label" htmlFor="store-logo">Store logo<input id="store-logo" type="file" accept="image/*" onChange={(event) => { const file = event.target.files?.[0] ?? null; setLogoFile(file); setLogoPreview(file ? URL.createObjectURL(file) : null); setLogoError(""); }} /></label>{displayedLogo ? <img className="seller-logo-preview" src={displayedLogo} alt="Logo draft preview" /> : <p className="seller-fine-print">No logo saved.</p>}<button type="button" className="seller-button seller-button-secondary" onClick={() => void uploadLogo()} disabled={logoPending}>{logoPending ? "Uploading…" : "Upload logo"}</button>{logoPreview ? <p className="seller-fine-print" role="status">This is a local preview only. Save keeps the previously confirmed logo until the new upload is confirmed.</p> : null}{logoError ? <p className="seller-field-error" role="alert">{logoError} Your other entries are preserved.</p> : null}</div><SellerField label="Primary colour" name="store-primary-colour" type="color" value={store.brand.primaryColor} onChange={(value) => updateBrand("primaryColor", value)} /><SellerField label="Accent colour" name="store-accent-colour" type="color" value={store.brand.accentColor} onChange={(value) => updateBrand("accentColor", value)} /><SellerSelect label="Font" name="store-font" value={store.brand.font} onChange={() => updateBrand("font", "plus-jakarta-sans")} options={[{ value: "plus-jakarta-sans", label: "Plus Jakarta Sans" }]} hint="One live storefront theme; no alternative production templates." /></div> : null}
      {activeSection === "settings" ? <div className="seller-form-grid"><SellerField label="Store display name" name="store-display-name" required value={store.displayName} onChange={(value) => update("displayName", value)} /><SellerField label="Store slug" name="store-slug" value={store.slug} onChange={(value) => update("slug", value)} /><SellerField label="WhatsApp country code" name="store-whatsapp-code" value={store.whatsappCountryCode} onChange={(value) => update("whatsappCountryCode", value as "+91")} /><SellerField label="WhatsApp number" name="store-whatsapp-number" value={store.whatsappNumber} onChange={(value) => update("whatsappNumber", value)} hint="+91 physical-product order handoff number" /><SellerField label="Business email" name="store-business-email" type="email" value={store.businessEmail} onChange={(value) => update("businessEmail", value)} /><SellerField label="Business phone" name="store-business-phone" type="tel" value={store.businessPhone} onChange={(value) => update("businessPhone", value)} /></div> : null}
      {activeSection === "settings" ? <SellerTextArea label="Store description" name="store-description" value={store.description} onChange={(value) => update("description", value)} rows={4} /> : null}
      {activeSection === "settings" ? <SellerTextArea label="Announcement" name="store-announcement" value={store.announcement} onChange={(value) => update("announcement", value)} rows={3} /> : null}
      {activeSection === "policies" ? <><SellerTextArea label="Returns policy" name="store-returns-policy" value={store.returnsPolicy} onChange={(value) => update("returnsPolicy", value)} rows={6} /><SellerTextArea label="Terms policy" name="store-terms-policy" value={store.termsPolicy} onChange={(value) => update("termsPolicy", value)} rows={6} /></> : null}
      {activeSection === "shipping" ? <><SellerTextArea label="Shipping policy" name="store-shipping-policy" value={store.shippingPolicy} onChange={(value) => update("shippingPolicy", value)} rows={5} hint="Seller-authored information; do not imply carrier integration." /><SellerTextArea label="Dispatch information" name="store-dispatch-info" value={store.dispatchInfo} onChange={(value) => update("dispatchInfo", value)} rows={4} /><SellerTextArea label="Delivery information" name="store-delivery-info" value={store.deliveryInfo} onChange={(value) => update("deliveryInfo", value)} rows={4} /><SellerTextArea label="Shipping charges" name="store-shipping-charges" value={store.shippingCharges} onChange={(value) => update("shippingCharges", value)} rows={3} /></> : null}
      <MutationNotice state={mutation} /><div className="seller-form-actions"><SubmitButton pending={mutation.status === "pending"} disabled={Boolean(loadError)}>Save {copy.title.toLowerCase()}</SubmitButton><SellerCheckbox label="Store is published" name="store-publication" checked={store.publicationStatus === "published"} onChange={(value) => update("publicationStatus", value ? "published" : "draft")} hint="The server must confirm publication requirements." /></div>
    </SellerPanel></form>
  </>;
}

export function StoreEditorWorkspace({ section }: { section: StoreSection }) {
  const resource = useSellerResource<SellerStore | null>("/api/seller/store", true);
  if (resource.status === "loading") return <><SellerBackLink href="/dashboard/store" /><DashboardPageHeader eyebrow="Store" title={sectionCopy[section].title} description={sectionCopy[section].description} /><SellerLoading label={`Loading ${sectionCopy[section].title.toLowerCase()}`} /></>;
  return <StoreEditorForm key={section} section={section} initial={resource.status === "success" && resource.data ? resource.data : emptyStore()} loaded={resource.status === "success" && Boolean(resource.data)} loadError={resource.status === "error" ? resource.error.message : undefined} onRetry={resource.retry} />;
}

export function StorePreviewWorkspace() {
  const resource = useSellerResource<SellerStore | null>("/api/seller/store", true);
  if (resource.status === "loading") return <><SellerBackLink href="/dashboard/store" /><DashboardPageHeader eyebrow="Store preview" title="Store preview" description="Loading the saved owner-only store record." /><SellerLoading label="Loading shared store preview" /></>;
  if (resource.status === "error") return <><SellerBackLink href="/dashboard/store" /><DashboardPageHeader eyebrow="Store preview" title="Preview unavailable" description="The shared renderer needs the saved owner-only store record." /><SellerError error={resource.error} onRetry={resource.retry} /><SellerButtonLink href="/dashboard/store/settings" variant="secondary">Open store settings</SellerButtonLink></>;
  if (!resource.data) return <><SellerBackLink href="/dashboard/store" /><DashboardPageHeader eyebrow="Store preview" title="Store preview" description="Save store settings before opening the shared renderer." /><SellerEmpty title="No store to preview" description="Save store settings before opening the shared renderer." action={<SellerButtonLink href="/dashboard/store/settings">Open store settings</SellerButtonLink>} /></>;
  return <><SellerBackLink href="/dashboard/store" label="Back to control centre" /><DashboardPageHeader eyebrow="Store preview" title={resource.data.displayName || "Store preview"} description="Shared renderer · actual saved owner data · one live BEEVO theme" actions={<SellerButtonLink href="/dashboard/store/settings" variant="secondary">Edit settings</SellerButtonLink>} /><StorePreviewRenderer store={resource.data} /></>;
}
