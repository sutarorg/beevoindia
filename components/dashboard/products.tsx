"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Plus, RefreshCw } from "lucide-react";
import type { SellerCategory, SellerList, SellerMedia, SellerOption, SellerProduct, SellerProductInput, SellerProductListItem, SellerVariant } from "@/lib/seller/contracts";
import { sellerUpload } from "@/lib/seller/client";
import { isConfirmedMedia, isSavedMediaUrl } from "@/lib/seller/media";
import { clearProductDraft, readProductDraft, writeProductDraft } from "@/lib/seller/draft";
import { DashboardPageHeader, SellerBackLink, SellerButtonLink, SellerCheckbox, SellerEmpty, SellerError, SellerField, SellerLoading, SellerPanel, SellerPagination, SellerSelect, SellerStatus, SellerTextArea, formatINR } from "./primitives";
import { ResourceBoundary, useSellerResource } from "./resource";
import { MutationNotice, SubmitButton, useSellerMutation } from "./common-client";
import { SellerDialog } from "./dialog";
import { ProductPreviewRenderer } from "./previews";

type ProductDraft = Omit<SellerProduct, "id" | "price" | "compareAtPrice" | "costPrice" | "stock" | "createdAt" | "updatedAt"> & {
  id: string;
  price: string;
  compareAtPrice: string;
  costPrice: string;
  stock: string;
};

function emptyDraft(): ProductDraft {
  return {
    id: "", name: "", slug: "", description: "", categoryId: "", categoryName: "", sku: "", price: "", compareAtPrice: "", costPrice: "", currency: "INR", images: [], trackInventory: true, stock: "0", outOfStock: false, options: [], variants: [], sizeChart: "", attributes: "", seoTitle: "", seoDescription: "", publicationStatus: "draft",
  };
}

function toDraft(product: SellerProduct): ProductDraft {
  return { ...product, price: String(product.price), compareAtPrice: product.compareAtPrice === null ? "" : String(product.compareAtPrice), costPrice: product.costPrice === null ? "" : String(product.costPrice), stock: String(product.stock) };
}

function toProduct(draft: ProductDraft, savedId: string): SellerProduct {
  return {
    ...draft,
    id: savedId || draft.id || "owner-draft",
    price: Number(draft.price) || 0,
    compareAtPrice: draft.compareAtPrice ? Number(draft.compareAtPrice) : null,
    costPrice: draft.costPrice ? Number(draft.costPrice) : null,
    stock: Number(draft.stock) || 0,
    createdAt: null,
    updatedAt: null,
  };
}

function toInput(draft: ProductDraft): SellerProductInput {
  return {
    name: draft.name, slug: draft.slug, description: draft.description, categoryId: draft.categoryId, categoryName: draft.categoryName, sku: draft.sku,
    price: Number(draft.price), compareAtPrice: draft.compareAtPrice ? Number(draft.compareAtPrice) : null, costPrice: draft.costPrice ? Number(draft.costPrice) : null, currency: "INR",
    images: draft.images.filter((image) => image.uploadStatus === "uploaded" && isSavedMediaUrl(image.url)), trackInventory: draft.trackInventory, stock: Number(draft.stock) || 0, outOfStock: draft.outOfStock, options: draft.options, variants: draft.variants,
    sizeChart: draft.sizeChart, attributes: draft.attributes, seoTitle: draft.seoTitle, seoDescription: draft.seoDescription, publicationStatus: draft.publicationStatus,
  };
}

function publicationChecks(draft: ProductDraft, savedId: string) {
  const uploadedMedia = draft.images.some((image) => image.uploadStatus === "uploaded" && isSavedMediaUrl(image.url));
  const validVariants = draft.variants.every((variant) => variant.sku.trim() && Number.isFinite(Number(variant.price)) && Number(variant.price) >= 0 && Number.isInteger(Number(variant.stock)) && Number(variant.stock) >= 0);
  return [
    { label: "Basic details", complete: Boolean(draft.name.trim() && draft.description.trim() && draft.categoryId) },
    { label: "INR pricing", complete: Number(draft.price) > 0 },
    { label: "Uploaded media", complete: uploadedMedia },
    { label: "Inventory and variants", complete: !draft.trackInventory || (Number.isInteger(Number(draft.stock)) && Number(draft.stock) >= 0 && validVariants) },
    { label: "Saved owner draft", complete: Boolean(savedId) },
  ];
}

function ProductListRows({ products }: { products: SellerProductListItem[] }) {
  return <>
    <div className="seller-table-wrap"><table className="seller-table seller-desktop-table"><caption>Physical products in this seller catalogue</caption><thead><tr><th scope="col">Product</th><th scope="col">Category</th><th scope="col">Price</th><th scope="col">Inventory</th><th scope="col">Status</th><th scope="col"><span className="seller-sr-only">Actions</span></th></tr></thead><tbody>{products.map((product) => <tr key={product.id}><td><div className="seller-product-cell">{product.imageUrl ? <img src={product.imageUrl} alt="" /> : <span className="seller-product-placeholder" aria-hidden="true">—</span>}<div><Link href={`/dashboard/products/${product.id}`}><strong>{product.name}</strong></Link><small>{product.sku} · {product.variantCount} variants</small></div></div></td><td>{product.categoryName || "Uncategorised"}</td><td>{formatINR(product.price)}</td><td>{product.outOfStock ? "Out of stock" : `${product.stock} in stock`}</td><td><SellerStatus tone={product.publicationStatus === "published" ? "success" : "neutral"}>{product.publicationStatus}</SellerStatus></td><td><Link href={`/dashboard/products/${product.id}`} className="seller-text-link">Edit</Link></td></tr>)}</tbody></table></div>
    <div className="seller-mobile-cards">{products.map((product) => <Link href={`/dashboard/products/${product.id}`} className="seller-product-card" key={product.id}><div>{product.imageUrl ? <img src={product.imageUrl} alt="" /> : <span className="seller-product-placeholder" aria-hidden="true">—</span>}<span><strong>{product.name}</strong><small>{product.sku} · {product.categoryName || "Uncategorised"}</small></span><SellerStatus tone={product.publicationStatus === "published" ? "success" : "neutral"}>{product.publicationStatus}</SellerStatus></div><p>{formatINR(product.price)} · {product.outOfStock ? "Out of stock" : `${product.stock} in stock`} · {product.variantCount} variants</p></Link>)}</div>
  </>;
}

export function ProductBrowser() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const params = new URLSearchParams({ page: String(page), pageSize: "10" });
  if (search) params.set("search", search);
  if (status) params.set("status", status);
  if (category) params.set("category", category);
  const resource = useSellerResource<SellerList<SellerProductListItem>>(`/api/seller/products?${params.toString()}`);
  const categories = useSellerResource<SellerList<SellerCategory>>("/api/seller/categories?page=1&pageSize=50");
  const categoryOptions = [{ value: "", label: "All categories" }, ...(categories.status === "success" ? categories.data.items.map((item) => ({ value: item.id, label: item.name })) : [])];

  function submit(event: FormEvent) { event.preventDefault(); setPage(1); setSearch(searchInput.trim()); }
  function clear() { setSearchInput(""); setSearch(""); setStatus(""); setCategory(""); setPage(1); }

  return <>
    <DashboardPageHeader eyebrow="Products" title="Physical product catalogue" description="Manage product details, variants, inventory, media, and publication from one owner-only workspace." actions={<Link href="/dashboard/products/new" className="seller-button seller-button-primary"><Plus size={17} aria-hidden="true" />Add product</Link>} />
    <SellerPanel title="Filter catalogue" description="List reads are paginated; variant details stay in the individual editor.">
      <form className="seller-filter-form" onSubmit={submit}><SellerField label="Search products" name="product-search" value={searchInput} onChange={setSearchInput} placeholder="Name, SKU, or category" /><SellerSelect label="Publication" name="product-status" value={status} onChange={(value) => { setStatus(value); setPage(1); }} options={[{ value: "", label: "All statuses" }, { value: "draft", label: "Draft" }, { value: "published", label: "Published" }, { value: "archived", label: "Archived" }]} /><SellerSelect label="Category" name="product-category" value={category} onChange={(value) => { setCategory(value); setPage(1); }} options={categoryOptions} hint={categories.status === "error" ? "Categories are unavailable; other filters still work." : undefined} /><div className="seller-filter-actions"><SubmitButton pending={resource.status === "loading"}><RefreshCw size={16} aria-hidden="true" />Apply filters</SubmitButton><button type="button" className="seller-button seller-button-secondary" onClick={clear}>Clear filters</button></div></form>
    </SellerPanel>
    <ResourceBoundary resource={resource} loadingLabel="Loading products">
      {(result) => result.items.length === 0 ? <SellerEmpty title="No products match these filters" description="The server returned no catalogue records for this query. Add a product or clear the filters." action={<><Link href="/dashboard/products/new" className="seller-button seller-button-primary">Add product</Link><button type="button" className="seller-button seller-button-secondary" onClick={clear}>Clear filters</button></>} /> : <><SellerPanel title="Catalogue" description={`${result.pagination.total} products · prices shown in INR`}><ProductListRows products={result.items} /></SellerPanel><SellerPagination page={result.pagination.page} totalPages={result.pagination.totalPages} total={result.pagination.total} onPage={setPage} /></>}
    </ResourceBoundary>
  </>;
}

function OptionEditor({ options, onChange }: { options: SellerOption[]; onChange: (options: SellerOption[]) => void }) {
  function update(id: string, patch: Partial<SellerOption>) { onChange(options.map((option) => option.id === id ? { ...option, ...patch } : option)); }
  return <div className="seller-option-list">{options.map((option) => <div className="seller-option-row" key={option.id}><SellerField label="Option name" name={`option-name-${option.id}`} value={option.name} onChange={(name) => update(option.id, { name })} /><SellerField label="Values" name={`option-values-${option.id}`} value={option.values.join(", ")} onChange={(values) => update(option.id, { values: values.split(",").map((value) => value.trim()).filter(Boolean) })} hint="Comma-separated values" /></div>)}<button type="button" className="seller-button seller-button-secondary" onClick={() => onChange([...options, { id: `local-option-${crypto.randomUUID()}`, name: "", values: [] }])}><Plus size={16} aria-hidden="true" />Add option</button></div>;
}

function parseCombination(value: string) {
  return Object.fromEntries(value.split(",").map((part) => part.split(":")).filter((parts) => parts.length >= 2).map(([key, ...rest]) => [key.trim(), rest.join(":").trim()]).filter(([key, value]) => key && value));
}

function VariantEditor({ variants, onChange }: { variants: SellerVariant[]; onChange: (variants: SellerVariant[]) => void }) {
  function update(id: string, patch: Partial<SellerVariant>) { onChange(variants.map((variant) => variant.id === id ? { ...variant, ...patch } : variant)); }
  return <div className="seller-variant-list">{variants.map((variant) => <fieldset className="seller-variant-row" key={variant.id}><legend>{variant.label || variant.sku || "Variant"}{variant.archived ? " · archived" : ""}</legend><div className="seller-form-grid"><SellerField label="Variant label" name={`variant-label-${variant.id}`} value={variant.label} onChange={(label) => update(variant.id, { label })} /><SellerField label="Option combination" name={`variant-combination-${variant.id}`} value={Object.entries(variant.combination).map(([key, value]) => `${key}: ${value}`).join(", ")} onChange={(combination) => update(variant.id, { combination: parseCombination(combination) })} hint="For example: Size: M, Colour: Sage" /><SellerField label="SKU" name={`variant-sku-${variant.id}`} value={variant.sku} onChange={(sku) => update(variant.id, { sku })} /><SellerField label="Price (INR)" name={`variant-price-${variant.id}`} type="number" min={0} step="0.01" value={variant.price} onChange={(price) => update(variant.id, { price: Number(price) })} /><SellerField label="Stock" name={`variant-stock-${variant.id}`} type="number" min={0} step={1} value={variant.stock} onChange={(stock) => update(variant.id, { stock: Number(stock) })} /><SellerCheckbox label="Archive this variant" name={`variant-archived-${variant.id}`} checked={variant.archived} onChange={(archived) => update(variant.id, { archived })} hint="Archiving preserves identity and history." /></div></fieldset>)}<button type="button" className="seller-button seller-button-secondary" onClick={() => onChange([...variants, { id: `local-variant-${crypto.randomUUID()}`, combination: {}, label: "", sku: "", price: Number(0), stock: 0, archived: false }])}><Plus size={16} aria-hidden="true" />Add variant</button></div>;
}

function ProductEditorForm({ initial, savedId: initialSavedId, ownerEmail }: { initial: ProductDraft; savedId: string; ownerEmail?: string }) {
  const [draft, setDraft] = useState(initial);
  const [savedId, setSavedId] = useState(initialSavedId);
  const [draftNotice, setDraftNotice] = useState(ownerEmail ? "" : "No verified account is available for tab-scoped recovery. Entered values remain only in this open tab.");
  useEffect(() => {
    if (!ownerEmail) return;
    const restored = readProductDraft(ownerEmail, initialSavedId || "new");
    if (!restored) return;
    try {
      const parsed = JSON.parse(restored) as ProductDraft;
      if (typeof parsed.name !== "string" || !Array.isArray(parsed.images)) throw new Error("Invalid stored product draft");
      const hasLocalFiles = parsed.images.some((image) => image.uploadStatus !== "uploaded" || !isSavedMediaUrl(image.url));
      const recovered = {
        ...emptyDraft(),
        ...parsed,
        images: parsed.images.filter((image) => image.uploadStatus === "uploaded" && isSavedMediaUrl(image.url)),
      };
      queueMicrotask(() => setDraft(recovered));
      queueMicrotask(() => setDraftNotice(hasLocalFiles
        ? "Recovered the saved draft fields. Reselect any local images that were not uploaded; their files cannot be restored from browser storage."
        : "Recovered the draft saved in this browser tab."));
    } catch { clearProductDraft(ownerEmail, initialSavedId || "new"); }
  }, [ownerEmail, initialSavedId]);
  useEffect(() => {
    if (!ownerEmail || !draft.name) return;
    const persisted = {
      ...draft,
      images: draft.images.map((image) => image.uploadStatus === "uploaded" && isSavedMediaUrl(image.url) ? image : { ...image, url: "" }),
    };
    writeProductDraft(ownerEmail, savedId || "new", persisted);
  }, [draft, ownerEmail, savedId]);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [files, setFiles] = useState<Array<{ file: File; imageId: string }>>([]);
  const [mediaPending, setMediaPending] = useState(false);
  const [mediaError, setMediaError] = useState("");
  const [validationError, setValidationError] = useState("");
  const mutation = useSellerMutation<SellerProduct>(
    savedId ? `/api/seller/products/${savedId}` : "/api/seller/products",
    savedId ? "PUT" : "POST",
    (data) => typeof data.id === "string" && data.id.length > 0 && typeof data.name === "string" && typeof data.price === "number" && Array.isArray(data.images),
  );
  const checks = publicationChecks(draft, savedId);
  const canPublish = checks.every((check) => check.complete) && mutation.status !== "pending";

  function update<K extends keyof ProductDraft>(key: K, value: ProductDraft[K]) { setDraft((current) => ({ ...current, [key]: value })); }

  async function save(event: FormEvent) {
    event.preventDefault();
    setValidationError("");
    if (!draft.name.trim() || !draft.price || Number(draft.price) < 0) {
      setValidationError("Enter a product name and a valid INR price before saving the core draft.");
      return;
    }
    if (draft.publicationStatus === "published" && !checks.every((check) => check.complete)) {
      setValidationError("Complete every publication requirement before saving a published product. Your draft entries are preserved.");
      return;
    }
    const result = await mutation.mutate({ ...toInput(draft), publicationStatus: draft.publicationStatus });
    if (result.ok && result.data && typeof result.data.id === "string") {
      setSavedId(result.data.id);
      if (draft.publicationStatus === "published") setDraft((current) => ({ ...current, publicationStatus: "published" }));
      if (ownerEmail) clearProductDraft(ownerEmail, "new");
    }
  }

  async function publish() {
    if (!canPublish) return;
    setValidationError("");
    const result = await mutation.mutate({ ...toInput(draft), publicationStatus: "published" });
    if (result.ok && result.data && typeof result.data.id === "string") {
      setSavedId(result.data.id);
      setDraft((current) => ({ ...current, publicationStatus: "published" }));
    }
  }

  function chooseFiles(fileList: FileList | null) {
    if (!fileList) return;
    const selected = Array.from(fileList).map((file) => ({ file, imageId: `local-media-${crypto.randomUUID()}` }));
    setFiles((current) => [...current, ...selected]);
    setDraft((current) => ({ ...current, images: [...current.images, ...selected.map(({ file, imageId }, index) => ({ id: imageId, name: file.name, url: URL.createObjectURL(file), alt: "", position: current.images.length + index, uploadStatus: "pending" as const }))] }));
    setMediaError("");
  }

  async function uploadMedia() {
    if (!savedId) { setMediaError("Save the core product draft first. Your selected images and all entered information are preserved."); return; }
    if (!files.length) { setMediaError("Choose at least one image before uploading."); return; }
    setMediaPending(true); setMediaError("");
    const confirmedFiles = new Set<string>();
    for (const { file, imageId } of files) {
      const result = await sellerUpload<SellerMedia>(`/api/seller/products/${savedId}/media`, file);
      if (!result.ok || !isConfirmedMedia(result.data)) {
        setMediaError(result.ok ? "The media service returned an incomplete or unsafe confirmation. Your entries are preserved; retry the upload." : result.message);
        continue;
      }
      confirmedFiles.add(imageId);
      const confirmed = result.data;
      setDraft((current) => ({ ...current, images: current.images.map((image) => image.id === imageId && image.uploadStatus === "pending" ? { ...confirmed, position: image.position } : image) }));
    }
    setFiles((current) => current.filter(({ imageId }) => !confirmedFiles.has(imageId)));
    setMediaPending(false);
  }

  return <>
    <SellerBackLink href={initial.id ? "/dashboard/products" : "/dashboard/products"} label="Back to products" />
    <DashboardPageHeader eyebrow={savedId ? "Edit product" : "New product"} title={draft.name || (savedId ? "Product editor" : "Add a physical product")} description="Save core details before media. Failed uploads and failed saves preserve every entered field." actions={<button type="button" className="seller-button seller-button-secondary" onClick={() => setPreviewOpen(true)}>Preview draft</button>} />
    <form onSubmit={save} className="seller-editor-form">
      <div className="seller-editor-grid"><div>
        <SellerPanel title="Basic details" description="Physical products only; one seller store owns this catalogue."><div className="seller-form-grid"><SellerField label="Product name" name="product-name" required value={draft.name} onChange={(value) => update("name", value)} /><SellerField label="SKU" name="product-sku" value={draft.sku} onChange={(value) => update("sku", value)} /><SellerField label="URL slug" name="product-slug" value={draft.slug} onChange={(value) => update("slug", value)} hint="Leave blank to let the server generate a slug." /><SellerField label="Category ID" name="product-category-id" value={draft.categoryId} onChange={(value) => update("categoryId", value)} hint="Choose a saved category from the Categories screen." /></div><SellerTextArea label="Description" name="product-description" value={draft.description} onChange={(value) => update("description", value)} rows={5} /><SellerTextArea label="Product details / attributes" name="product-attributes" value={draft.attributes} onChange={(value) => update("attributes", value)} rows={3} /></SellerPanel>
        <SellerPanel title="Media" description="Images are local draft previews until the media service confirms an upload."><label className="seller-file-label" htmlFor="product-media">Choose images<input id="product-media" type="file" accept="image/*" multiple onChange={(event) => chooseFiles(event.target.files)} /></label>{draft.images.length ? <div className="seller-media-grid">{draft.images.map((image) => <div className="seller-media-item" key={image.id}><img src={image.url} alt={image.alt || image.name} /><div><strong>{image.name}</strong><SellerStatus tone={image.uploadStatus === "uploaded" ? "success" : image.uploadStatus === "failed" ? "error" : "warning"}>{image.uploadStatus}</SellerStatus></div></div>)}</div> : <p className="seller-fine-print">No images selected. Publishing requires uploaded media.</p>}{mediaError ? <div className="seller-mutation seller-mutation-error" role="alert">{mediaError} Your entries are preserved.</div> : null}<div className="seller-form-actions"><button type="button" className="seller-button seller-button-secondary" onClick={() => void uploadMedia()} disabled={mediaPending}>{mediaPending ? "Uploading…" : "Upload selected images"}</button></div></SellerPanel>
        <SellerPanel title="Pricing" description="All product prices are INR. Cost price is optional seller information."><div className="seller-form-grid"><SellerField label="Price (INR)" name="product-price" type="number" min={0} step="0.01" required value={draft.price} onChange={(value) => update("price", value)} /><SellerField label="Compare-at price (INR)" name="product-compare-price" type="number" min={0} step="0.01" value={draft.compareAtPrice} onChange={(value) => update("compareAtPrice", value)} /><SellerField label="Cost price (INR)" name="product-cost-price" type="number" min={0} step="0.01" value={draft.costPrice} onChange={(value) => update("costPrice", value)} /></div></SellerPanel>
        <SellerPanel title="Inventory" description="Track stock at product and variant level; do not regenerate variant identity after orders reference it."><SellerCheckbox label="Track inventory" name="product-track-inventory" checked={draft.trackInventory} onChange={(value) => update("trackInventory", value)} /><div className="seller-form-grid"><SellerField label="Product stock" name="product-stock" type="number" min={0} step={1} value={draft.stock} onChange={(value) => update("stock", value)} /><SellerCheckbox label="Mark out of stock" name="product-out-of-stock" checked={draft.outOfStock} onChange={(value) => update("outOfStock", value)} /></div></SellerPanel>
        <SellerPanel title="Variants and options" description="Add size, colour, or other physical variants. Existing variants are archived, never destructively regenerated."><OptionEditor options={draft.options} onChange={(value) => update("options", value)} /><VariantEditor variants={draft.variants} onChange={(value) => update("variants", value)} /></SellerPanel>
        <SellerPanel title="Optional size chart and SEO" description="These fields are optional for a draft and are checked again before publication."><SellerTextArea label="Size chart" name="product-size-chart" value={draft.sizeChart} onChange={(value) => update("sizeChart", value)} rows={4} /><div className="seller-form-grid"><SellerField label="SEO title" name="product-seo-title" value={draft.seoTitle} onChange={(value) => update("seoTitle", value)} /><SellerField label="SEO description" name="product-seo-description" value={draft.seoDescription} onChange={(value) => update("seoDescription", value)} /></div></SellerPanel>
      </div><aside className="seller-editor-aside">
        <SellerPanel title="Publication checklist" description="Publishing is sent to the server only after every requirement is met."><p className="seller-fine-print" role="status">{draftNotice || "Draft entries are preserved after failed saves and uploads."}</p><ul className="seller-checklist">{checks.map((check) => <li key={check.label}><SellerStatus tone={check.complete ? "success" : "warning"}>{check.complete ? "Ready" : "Required"}</SellerStatus><span>{check.label}</span></li>)}</ul><SellerSelect label="Publication status" name="product-publication-status" value={draft.publicationStatus} onChange={(value) => update("publicationStatus", value as ProductDraft["publicationStatus"])} options={[{ value: "draft", label: "Draft" }, { value: "published", label: "Published" }, { value: "archived", label: "Archived" }]} /><MutationNotice state={mutation} />{validationError ? <div className="seller-mutation seller-mutation-error" role="alert">{validationError}</div> : null}<div className="seller-sticky-actions"><SubmitButton pending={mutation.status === "pending"}>Save core draft</SubmitButton><button type="button" className="seller-button seller-button-secondary" onClick={() => setPreviewOpen(true)}>Preview draft</button><button type="button" className="seller-button seller-button-primary" onClick={() => void publish()} disabled={!canPublish}>Publish product</button>{!canPublish ? <p className="seller-fine-print">Complete the checklist and save the owner draft before publishing.</p> : null}</div></SellerPanel>
      </aside></div>
    </form>
    <SellerDialog open={previewOpen} title="Owner-only product preview" description="This renderer uses the current saved or local draft data. It is not a public unpublished route." onClose={() => setPreviewOpen(false)}><ProductPreviewRenderer product={toProduct(draft, savedId)} ownerDraft /></SellerDialog>
  </>;
}

function ExistingProductEditor({ id }: { id: string }) {
  const resource = useSellerResource<SellerProduct>(`/api/seller/products/${encodeURIComponent(id)}`);
  const owner = useSellerResource<import("@/lib/seller/contracts").SellerAccount>("/api/seller/account");
  if (resource.status === "loading" || owner.status === "loading") return <><SellerBackLink href="/dashboard/products" /><DashboardPageHeader eyebrow="Products" title="Product editor" description="Loading the owner-only product record." /><SellerLoading label="Loading product editor" /></>;
  if (resource.status === "error") return <><SellerBackLink href="/dashboard/products" /><DashboardPageHeader eyebrow="Products" title="Product editor" description="The product record could not be loaded." /><SellerError error={resource.error} onRetry={resource.retry} /></>;
  if (owner.status === "error") return <><SellerBackLink href="/dashboard/products" /><DashboardPageHeader eyebrow="Products" title="Product editor" description="The owner account could not be verified." /><SellerError error={owner.error} onRetry={owner.retry} /></>;
  return <ProductEditorForm key={resource.data.id} initial={toDraft(resource.data)} savedId={resource.data.id} ownerEmail={owner.data.email} />;
}

export function ProductWorkspace({ id }: { id?: string }) {
  return id ? <ExistingProductEditor id={id} /> : <ProductDraftRecovery />;
}

function ProductDraftRecovery() {
  const owner = useSellerResource<import("@/lib/seller/contracts").SellerAccount>("/api/seller/account");
  if (owner.status === "loading") return <SellerLoading label="Checking account access" />;
  if (owner.status === "error") return <ProductEditorForm initial={emptyDraft()} savedId="" />;
  return <ProductEditorForm initial={emptyDraft()} savedId="" ownerEmail={owner.data.email} />;
}

export function ProductPreviewWorkspace({ id }: { id: string }) {
  const resource = useSellerResource<SellerProduct>(`/api/seller/products/${encodeURIComponent(id)}`);
  if (resource.status === "loading") return <><SellerBackLink href={`/dashboard/products/${id}`} /><DashboardPageHeader eyebrow="Product preview" title="Product preview" description="Loading the owner-only product record." /><SellerLoading label="Loading product preview" /></>;
  if (resource.status === "error") return <><SellerBackLink href={`/dashboard/products/${id}`} /><DashboardPageHeader eyebrow="Product preview" title="Preview unavailable" description="The owner-only product record is not available." /><SellerError error={resource.error} onRetry={resource.retry} /></>;
  return <><SellerBackLink href={`/dashboard/products/${id}`} label="Back to product" /><DashboardPageHeader eyebrow="Product preview" title={resource.data.name || "Product preview"} description="Shared renderer · owner-only record · no public unpublished route" actions={<SellerButtonLink href={`/dashboard/products/${id}`} variant="secondary">Edit product</SellerButtonLink>} /><ProductPreviewRenderer product={resource.data} /></>;
}
