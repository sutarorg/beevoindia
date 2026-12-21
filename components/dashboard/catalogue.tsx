"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import type { SellerCategory, SellerDiscount, SellerDiscountInput, SellerDiscountUsage, SellerList } from "@/lib/seller/contracts";
import { DashboardPageHeader, SellerBackLink, SellerCheckbox, SellerEmpty, SellerError, SellerField, SellerLoading, SellerPanel, SellerPagination, SellerSelect, SellerStatus, SellerTextArea } from "./primitives";
import { ResourceBoundary, useSellerResource } from "./resource";
import { MutationNotice, SubmitButton, useSellerMutation } from "./common-client";
import { SellerDialog } from "./dialog";

function CategoryEditorForm({ initial, savedId: initialSavedId }: { initial: SellerCategory; savedId: string }) {
  const [savedId, setSavedId] = useState(initialSavedId);
  const [name, setName] = useState(initial.name);
  const [slug, setSlug] = useState(initial.slug);
  const [description, setDescription] = useState(initial.description);
  const [position, setPosition] = useState(String(initial.position));
  const mutation = useSellerMutation<SellerCategory>(
    savedId ? `/api/seller/categories/${savedId}` : "/api/seller/categories",
    savedId ? "PUT" : "POST",
    (data) => typeof data.id === "string" && data.id.length > 0,
  );
  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = await mutation.mutate({ name, slug, description, position: Number(position) });
    if (result.ok && result.data?.id) setSavedId(result.data.id);
  }
  return <><SellerBackLink href="/dashboard/categories" label="Back to categories" /><DashboardPageHeader eyebrow={savedId ? "Edit category" : "New category"} title={name || "Category"} description="Categories organise physical products. Reordering and archiving are separate confirmed actions." /><SellerPanel title="Category details"><form onSubmit={submit} className="seller-narrow-form"><SellerField label="Category name" name="category-name" required value={name} onChange={setName} /><SellerField label="Slug" name="category-slug" value={slug} onChange={setSlug} hint="Leave blank to let the server generate a unique slug." /><SellerTextArea label="Description" name="category-description" value={description} onChange={setDescription} /><SellerField label="Display position" name="category-position" type="number" min={0} step={1} value={position} onChange={setPosition} /><MutationNotice state={mutation} /><SubmitButton pending={mutation.status === "pending"}>Save category</SubmitButton></form></SellerPanel></>;
}

function ExistingCategory({ id }: { id: string }) {
  const resource = useSellerResource<SellerCategory>(`/api/seller/categories/${encodeURIComponent(id)}`);
  if (resource.status === "loading") return <><SellerBackLink href="/dashboard/categories" /><DashboardPageHeader eyebrow="Categories" title="Edit category" description="Loading the owner-only category record." /><SellerLoading label="Loading category" /></>;
  if (resource.status === "error") return <><SellerBackLink href="/dashboard/categories" /><DashboardPageHeader eyebrow="Categories" title="Edit category" description="The category record could not be loaded." /><SellerError error={resource.error} onRetry={resource.retry} /></>;
  return <CategoryEditorForm key={resource.data.id} initial={resource.data} savedId={resource.data.id} />;
}

export function CategoryWorkspace({ id }: { id?: string }) {
  return id ? <ExistingCategory id={id} /> : <CategoryEditorForm initial={{ id: "", name: "", slug: "", description: "", position: 0, archived: false, productCount: 0 }} savedId="" />;
}

function CategoryActions({ category, onChanged }: { category: SellerCategory; onChanged: () => void }) {
  const reorder = useSellerMutation<SellerCategory>("/api/seller/categories/reorder", "PATCH", (data) => data.id === category.id);
  const archive = useSellerMutation<SellerCategory>(`/api/seller/categories/${category.id}`, "PATCH", (data) => data.id === category.id && data.archived === true);
  const [confirmOpen, setConfirmOpen] = useState(false);
  async function move(direction: "up" | "down") {
    const result = await reorder.mutate({ id: category.id, direction });
    if (result.ok) onChanged();
  }
  async function archiveCategory() {
    const result = await archive.mutate({ archived: true });
    if (result.ok) { setConfirmOpen(false); onChanged(); }
  }
  return <div className="seller-row-actions"><MutationNotice state={reorder} /><button type="button" className="seller-icon-button" onClick={() => void move("up")} aria-label={`Move ${category.name} up`}><ArrowUp size={16} aria-hidden="true" /></button><button type="button" className="seller-icon-button" onClick={() => void move("down")} aria-label={`Move ${category.name} down`}><ArrowDown size={16} aria-hidden="true" /></button><Link href={`/dashboard/categories/${category.id}`} className="seller-text-link">Edit</Link><button type="button" className="seller-button seller-button-danger" onClick={() => setConfirmOpen(true)}>Archive</button><SellerDialog open={confirmOpen} title={`Archive ${category.name}?`} description="Archiving hides the category from new product selection. Existing product references and history are preserved." onClose={() => setConfirmOpen(false)}><MutationNotice state={archive} /><div className="seller-form-actions"><button type="button" className="seller-button seller-button-secondary" onClick={() => setConfirmOpen(false)}>Cancel</button><button type="button" className="seller-button seller-button-danger" onClick={() => void archiveCategory()} disabled={archive.status === "pending"}>Confirm archive</button></div></SellerDialog></div>;
}

export function CategoryBrowser() {
  const [page, setPage] = useState(1);
  const resource = useSellerResource<SellerList<SellerCategory>>(`/api/seller/categories?page=${page}&pageSize=10`);
  return <><DashboardPageHeader eyebrow="Products" title="Categories" description="Create, reorder, edit, and archive physical-product categories without losing product references." actions={<Link href="/dashboard/categories/new" className="seller-button seller-button-primary"><Plus size={17} aria-hidden="true" />New category</Link>} /><ResourceBoundary resource={resource} loadingLabel="Loading categories">{(result) => result.items.length === 0 ? <SellerEmpty title="No categories yet" description="Create a category before assigning products to it." action={<Link href="/dashboard/categories/new" className="seller-button seller-button-primary">New category</Link>} /> : <><SellerPanel title="Category list" description="Use the arrow controls to request a new display order."><div className="seller-table-wrap"><table className="seller-table"><caption>Physical product categories</caption><thead><tr><th scope="col">Category</th><th scope="col">Position</th><th scope="col">Products</th><th scope="col">Status</th><th scope="col"><span className="seller-sr-only">Actions</span></th></tr></thead><tbody>{result.items.map((category) => <tr key={category.id}><td><Link href={`/dashboard/categories/${category.id}`}><strong>{category.name}</strong></Link><small>{category.slug}</small></td><td>{category.position}</td><td>{category.productCount}</td><td><SellerStatus tone={category.archived ? "neutral" : "success"}>{category.archived ? "Archived" : "Active"}</SellerStatus></td><td><CategoryActions category={category} onChanged={resource.retry} /></td></tr>)}</tbody></table></div></SellerPanel><SellerPagination page={result.pagination.page} totalPages={result.pagination.totalPages} total={result.pagination.total} onPage={setPage} /></>}</ResourceBoundary></>;
}

function DiscountEditorForm({ initial, savedId: initialSavedId }: { initial: SellerDiscount; savedId: string }) {
  const [savedId, setSavedId] = useState(initialSavedId);
  const [code, setCode] = useState(initial.code);
  const [name, setName] = useState(initial.name);
  const [scope, setScope] = useState<SellerDiscount["scope"]>(initial.scope);
  const [discountType, setDiscountType] = useState<SellerDiscount["discountType"]>(initial.discountType ?? "percent");
  const [discountValue, setDiscountValue] = useState(initial.discountValue ? String(initial.discountValue) : "10");
  const [targetIds, setTargetIds] = useState((initial.targetIds ?? []).join(", "));
  const [startsAt, setStartsAt] = useState(initial.startsAt.slice(0, 16));
  const [endsAt, setEndsAt] = useState(initial.endsAt.slice(0, 16));
  const [usageLimit, setUsageLimit] = useState(initial.usageLimit === null ? "" : String(initial.usageLimit));
  const [active, setActive] = useState(initial.active);
  const [validationError, setValidationError] = useState("");
  const mutation = useSellerMutation<SellerDiscount>(
    savedId ? `/api/seller/discounts/${savedId}` : "/api/seller/discounts",
    savedId ? "PUT" : "POST",
    (data) => typeof data.id === "string" && data.id.length > 0 && Array.isArray(data.targetIds) && data.targetIds.length > 0 && typeof data.usageLimit === "number" && Number.isInteger(data.usageLimit) && data.usageLimit > 0,
  );
  async function submit(event: FormEvent) {
    event.preventDefault();
    const selectedTargetIds = Array.from(new Set(targetIds.split(",").map((value) => value.trim()).filter(Boolean)));
    const numericUsageLimit = Number(usageLimit);
    if (!selectedTargetIds.length) {
      setValidationError(`Enter at least one existing ${scope === "products" ? "product" : "category"} ID. The server must verify ownership before saving.`);
      return;
    }
    if (!usageLimit || !Number.isInteger(numericUsageLimit) || numericUsageLimit < 1) {
      setValidationError("Enter a positive whole-number usage limit. Unlimited discounts are not offered.");
      return;
    }
    const numericDiscountValue = Number(discountValue);
    if (!discountValue || !Number.isFinite(numericDiscountValue) || numericDiscountValue <= 0 || (discountType === "percent" && numericDiscountValue > 100)) {
      setValidationError("Enter a positive discount value. Percentage discounts cannot exceed 100.");
      return;
    }
    const start = new Date(startsAt);
    const end = new Date(endsAt);
    if (!startsAt || !endsAt || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start >= end) {
      setValidationError("Enter a valid start and end time, with the end after the start.");
      return;
    }
    setValidationError("");
    const input: SellerDiscountInput = { code, name, ruleDescription: `Applies only to ${selectedTargetIds.length} selected ${scope} within the scheduled window and positive usage limit.`, scope, discountType, discountValue: numericDiscountValue, targetIds: selectedTargetIds, startsAt: start.toISOString(), endsAt: end.toISOString(), usageLimit: numericUsageLimit, active };
    const result = await mutation.mutate(input);
    if (result.ok && result.data?.id) setSavedId(result.data.id);
  }
  return <><SellerBackLink href="/dashboard/discounts" label="Back to discounts" /><DashboardPageHeader eyebrow={savedId ? "Edit discount" : "New discount"} title={name || "Discount"} description="Only bounded scope, schedule, and usage-limit rules are offered. The server must enforce them." /><SellerPanel title="Discount rule"><form onSubmit={submit} className="seller-narrow-form"><SellerField label="Code" name="discount-code" required value={code} onChange={setCode} /><SellerField label="Internal name" name="discount-name" required value={name} onChange={setName} /><SellerSelect label="Scope" name="discount-scope" value={scope} onChange={(value) => { setScope(value as SellerDiscount["scope"]); setTargetIds(""); }} options={[{ value: "products", label: "Selected products" }, { value: "categories", label: "Selected categories" }]} hint="Choose the target type, then enter existing IDs. Changing scope clears the previous IDs." /><div className="seller-form-grid"><SellerSelect label="Discount type" name="discount-type" value={discountType} onChange={(value) => setDiscountType(value as SellerDiscount["discountType"])} options={[{ value: "percent", label: "Percentage" }, { value: "fixed", label: "Fixed INR" }]} /><SellerField label={discountType === "percent" ? "Discount percent" : "Discount amount (INR)"} name="discount-value" type="number" min={0.01} max={discountType === "percent" ? 100 : undefined} step="0.01" required value={discountValue} onChange={setDiscountValue} /></div><SellerField label={scope === "products" ? "Target product IDs" : "Target category IDs"} name="discount-target-ids" required value={targetIds} onChange={setTargetIds} hint="Comma-separated existing IDs. The server must verify seller ownership and persist every target." /><div className="seller-form-grid"><SellerField label="Starts at" name="discount-starts" type="datetime-local" required value={startsAt} onChange={setStartsAt} /><SellerField label="Ends at" name="discount-ends" type="datetime-local" required value={endsAt} onChange={setEndsAt} /></div><SellerField label="Usage limit" name="discount-usage-limit" type="number" min={1} step={1} required value={usageLimit} onChange={setUsageLimit} hint="Required positive whole number. Unlimited discounts are not offered; the server must enforce this limit." /><SellerCheckbox label="Active" name="discount-active" checked={active} onChange={setActive} hint="The server still checks the schedule and usage count." />{validationError ? <p className="seller-field-error" role="alert">{validationError}</p> : null}<MutationNotice state={mutation} /><SubmitButton pending={mutation.status === "pending"}>Save discount</SubmitButton></form></SellerPanel></>;
}

function ExistingDiscount({ id }: { id: string }) {
  const resource = useSellerResource<SellerDiscount>(`/api/seller/discounts/${encodeURIComponent(id)}`);
  if (resource.status === "loading") return <><SellerBackLink href="/dashboard/discounts" /><DashboardPageHeader eyebrow="Discounts" title="Edit discount" description="Loading the owner-only discount record." /><SellerLoading label="Loading discount" /></>;
  if (resource.status === "error") return <><SellerBackLink href="/dashboard/discounts" /><DashboardPageHeader eyebrow="Discounts" title="Edit discount" description="The discount record could not be loaded." /><SellerError error={resource.error} onRetry={resource.retry} /></>;
  return <DiscountEditorForm key={resource.data.id} initial={resource.data} savedId={resource.data.id} />;
}

export function DiscountWorkspace({ id }: { id?: string }) {
  return id ? <ExistingDiscount id={id} /> : <DiscountEditorForm initial={{ id: "", code: "", name: "", ruleDescription: "", scope: "products", discountType: "percent", discountValue: 10, targetIds: [], startsAt: "", endsAt: "", usageLimit: null, usageCount: 0, active: true, status: "draft" }} savedId="" />;
}

export function DiscountBrowser() {
  const [page, setPage] = useState(1);
  const resource = useSellerResource<SellerList<SellerDiscount>>(`/api/seller/discounts?page=${page}&pageSize=10`);
  return <><DashboardPageHeader eyebrow="Products" title="Discounts" description="Create bounded discount rules and inspect actual usage records. No unenforceable rule types are offered." actions={<Link href="/dashboard/discounts/new" className="seller-button seller-button-primary"><Plus size={17} aria-hidden="true" />New discount</Link>} /><ResourceBoundary resource={resource} loadingLabel="Loading discounts">{(result) => result.items.length === 0 ? <SellerEmpty title="No discounts yet" description="Create a discount with only rules the seller API can enforce." action={<Link href="/dashboard/discounts/new" className="seller-button seller-button-primary">New discount</Link>} /> : <><SellerPanel title="Discount rules" description="Status and usage counts come from the server."><div className="seller-table-wrap"><table className="seller-table"><caption>Discount rules for this seller</caption><thead><tr><th scope="col">Code</th><th scope="col">Rule</th><th scope="col">Window</th><th scope="col">Usage</th><th scope="col">Status</th><th scope="col"><span className="seller-sr-only">Actions</span></th></tr></thead><tbody>{result.items.map((discount) => <tr key={discount.id}><td><Link href={`/dashboard/discounts/${discount.id}`}><strong>{discount.code}</strong></Link><small>{discount.name}</small></td><td>{discount.scope}</td><td>{discount.startsAt.slice(0, 10)} → {discount.endsAt.slice(0, 10)}</td><td>{discount.usageCount}{discount.usageLimit === null ? " / limit unavailable" : ` / ${discount.usageLimit}`}</td><td><SellerStatus>{discount.status}</SellerStatus></td><td><div className="seller-row-actions"><Link href={`/dashboard/discounts/${discount.id}`} className="seller-text-link">Edit</Link><Link href={`/dashboard/discounts/${discount.id}/usage`} className="seller-text-link">Usage</Link></div></td></tr>)}</tbody></table></div></SellerPanel><SellerPagination page={result.pagination.page} totalPages={result.pagination.totalPages} total={result.pagination.total} onPage={setPage} /></>}</ResourceBoundary></>;
}

export function DiscountUsageWorkspace({ id }: { id: string }) {
  const [page, setPage] = useState(1);
  const resource = useSellerResource<SellerList<SellerDiscountUsage>>(`/api/seller/discounts/${encodeURIComponent(id)}/usage?page=${page}&pageSize=10`);
  return <><SellerBackLink href={`/dashboard/discounts/${id}`} label="Back to discount" /><DashboardPageHeader eyebrow="Discount usage" title="Usage records" description="Only applications returned by the seller API are shown. No CSV export is offered without a download API." /><ResourceBoundary resource={resource} loadingLabel="Loading discount usage">{(result) => result.items.length === 0 ? <SellerEmpty title="No usage recorded" description="The server returned no applications for this discount." /> : <><SellerPanel title="Applications" description={`${result.pagination.total} records`}><div className="seller-table-wrap"><table className="seller-table"><caption>Discount applications</caption><thead><tr><th scope="col">Order</th><th scope="col">Applied</th><th scope="col">Discount amount</th><th scope="col">Status</th></tr></thead><tbody>{result.items.map((usage) => <tr key={usage.id}><td>{usage.orderReference}</td><td>{usage.appliedAt.slice(0, 10)}</td><td>₹{usage.discountAmount.toLocaleString("en-IN")}</td><td>{usage.status}</td></tr>)}</tbody></table></div></SellerPanel><SellerPagination page={result.pagination.page} totalPages={result.pagination.totalPages} total={result.pagination.total} onPage={setPage} /></>}</ResourceBoundary></>;
}
