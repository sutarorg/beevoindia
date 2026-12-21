"use client";

import { useCallback, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import type { AdminList } from "@/lib/admin/contracts";
import { parseAdminList } from "@/lib/admin/validation";
import { useAdminResource } from "./resource";
import { AdminEmpty, AdminError, AdminLoading, formatAdminDate } from "./primitives";

export type AdminColumn<T> = {
  key: string;
  label: string;
  render: (item: T) => ReactNode;
  sortValue?: (item: T) => string | number | null;
};

export type AdminFilterField = {
  name: string;
  label: string;
  type?: "search" | "select" | "date";
  options?: readonly { value: string; label: string }[];
  placeholder?: string;
};

type Query = { filters: Record<string, string>; sort: string; order: "asc" | "desc"; page: number; pageSize: number };

function pathFor(endpoint: string, query: Query) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query.filters)) if (value) params.set(key, value);
  if (query.sort) { params.set("sort", query.sort); params.set("order", query.order); }
  params.set("page", String(query.page));
  params.set("pageSize", String(query.pageSize));
  return `${endpoint}?${params.toString()}`;
}

function stableSort<T>(items: T[], column: AdminColumn<T> | undefined, order: "asc" | "desc") {
  if (!column?.sortValue) return items;
  return items.map((item, index) => ({ item, index })).sort((a, b) => {
    const av = column.sortValue?.(a.item);
    const bv = column.sortValue?.(b.item);
    const comparison = av === bv ? 0 : av == null ? 1 : bv == null ? -1 : av < bv ? -1 : 1;
    return (comparison || a.index - b.index) * (order === "asc" ? 1 : -1);
  }).map(({ item }) => item);
}

export function AdminListSection<T>({ endpoint, title, description, columns, parseItem, filters = [], getRowKey, onSelect, rowActions, emptyTitle = "No records returned", emptyDescription = "The server returned an empty result set.", revisionKey = 0 }: {
  endpoint: string;
  title: string;
  description: string;
  columns: AdminColumn<T>[];
  parseItem: (value: unknown) => T | null;
  filters?: AdminFilterField[];
  getRowKey: (item: T) => string;
  onSelect?: (item: T) => void;
  rowActions?: (item: T) => ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  revisionKey?: unknown;
}) {
  const [draft, setDraft] = useState<Record<string, string>>({});
  // Client-side sorting is used only while the server has not supplied a sort; server sorts remain authoritative.
  const [query, setQuery] = useState<Query>({ filters: {}, sort: "", order: "asc", page: 1, pageSize: 10 });
  const path = pathFor(endpoint, query);
  const parse = useCallback((value: unknown) => parseAdminList(value, parseItem), [parseItem]);
  const resource = useAdminResource<AdminList<T>>(path, parse, revisionKey);
  const data = resource.status === "success" ? resource.data : null;
  const activeColumn = columns.find((column) => column.key === query.sort);
  const rows = useMemo(() => stableSort(data?.items ?? [], activeColumn, query.order), [data, activeColumn, query.order]);
  const hasActions = Boolean(onSelect || rowActions);

  function applyFilters(event: FormEvent) {
    event.preventDefault();
    setQuery((current) => ({ ...current, filters: { ...draft }, page: 1 }));
  }
  function clearFilters() {
    setDraft({});
    setQuery((current) => ({ ...current, filters: {}, page: 1 }));
  }
  function sortBy(column: AdminColumn<T>) {
    if (!column.sortValue) return;
    setQuery((current) => ({ ...current, sort: column.key, order: current.sort === column.key && current.order === "asc" ? "desc" : "asc", page: 1 }));
  }
  function goToPage(page: number) {
    setQuery((current) => ({ ...current, page: Math.max(1, page) }));
  }

  return <section className="admin-panel admin-list-section" aria-labelledby={`${endpoint.replaceAll(/[^a-z0-9]/gi, "-")}-title`}><div className="admin-panel-header"><div><h2 id={`${endpoint.replaceAll(/[^a-z0-9]/gi, "-")}-title`}>{title}</h2><p>{description}</p></div>{data ? <p className="admin-freshness">Freshness {formatAdminDate(data.freshness)}</p> : null}</div>
    {filters.length ? <form className="admin-filter-form" onSubmit={applyFilters}><div className="admin-filter-grid">{filters.map((field) => <div className="admin-field" key={field.name}><label htmlFor={`${endpoint}-${field.name}`}>{field.label}</label>{field.type === "select" ? <select id={`${endpoint}-${field.name}`} value={draft[field.name] ?? ""} onChange={(event) => setDraft((current) => ({ ...current, [field.name]: event.target.value }))}><option value="">All</option>{field.options?.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select> : <div className="admin-input-with-icon">{field.type === "search" ? <Search size={16} aria-hidden="true" /> : null}<input id={`${endpoint}-${field.name}`} type={field.type === "date" ? "date" : "search"} value={draft[field.name] ?? ""} placeholder={field.placeholder} onChange={(event) => setDraft((current) => ({ ...current, [field.name]: event.target.value }))} /></div>}</div>)}</div><div className="admin-filter-actions"><button type="submit" className="admin-button admin-button-primary">Apply filters</button><button type="button" className="admin-button admin-button-secondary" onClick={clearFilters}>Clear</button></div></form> : null}
    {resource.status === "loading" ? <AdminLoading label={`Loading ${title.toLowerCase()}`} /> : null}
    {resource.status === "error" ? <AdminError error={resource.error} onRetry={resource.retry} /> : null}
    {data && rows.length === 0 ? <AdminEmpty title={emptyTitle} description={emptyDescription} /> : null}
    {data && rows.length > 0 ? <><div className="admin-table-wrap"><table className="admin-table"><caption className="admin-sr-only">{title}</caption><thead><tr>{columns.map((column) => <th key={column.key} scope="col" aria-sort={query.sort === column.key ? query.order === "asc" ? "ascending" : "descending" : undefined}>{column.sortValue ? <button type="button" className="admin-sort-button" onClick={() => sortBy(column)}>{column.label}<span aria-hidden="true">{query.sort === column.key ? query.order === "asc" ? " ↑" : " ↓" : ""}</span></button> : column.label}</th>)}{hasActions ? <th scope="col">Actions</th> : null}</tr></thead><tbody>{rows.map((item) => <tr key={getRowKey(item)}>{columns.map((column) => <td key={column.key} data-label={column.label}>{column.render(item)}</td>)}{hasActions ? <td data-label="Actions"><div className="admin-row-actions">{onSelect ? <button type="button" className="admin-text-button" onClick={() => onSelect(item)}>View details</button> : null}{rowActions?.(item)}</div></td> : null}</tr>)}</tbody></table></div><ul className="admin-mobile-cards">{rows.map((item) => <li key={getRowKey(item)}><dl>{columns.map((column) => <div key={column.key}><dt>{column.label}</dt><dd>{column.render(item)}</dd></div>)}</dl>{hasActions ? <div className="admin-row-actions">{onSelect ? <button type="button" className="admin-text-button" onClick={() => onSelect(item)}>View details</button> : null}{rowActions?.(item)}</div> : null}</li>)}</ul><div className="admin-pagination"><button type="button" className="admin-button admin-button-secondary" disabled={query.page <= 1} onClick={() => goToPage(query.page - 1)}><ChevronLeft size={16} aria-hidden="true" />Previous</button><span>Page {data.pagination.page} of {data.pagination.totalPages} · {data.pagination.total} records</span><button type="button" className="admin-button admin-button-secondary" disabled={query.page >= data.pagination.totalPages} onClick={() => goToPage(query.page + 1)}>Next<ChevronRight size={16} aria-hidden="true" /></button><label className="admin-page-size">Rows per page<select value={query.pageSize} onChange={(event) => setQuery((current) => ({ ...current, pageSize: Number(event.target.value), page: 1 }))}><option value={10}>10</option><option value={25}>25</option><option value={50}>50</option></select></label></div></> : null}
  </section>;
}
