"use client";

import { useState, type ReactNode } from "react";
import { AdminListSection, type AdminColumn, type AdminFilterField } from "./data-table";
import { AdminDetailPanel, AdminPageHeader } from "./primitives";

export function AdminResourceSection<T>({ endpoint, eyebrow, title, description, columns, parseItem, filters, getRowKey, detailTitle, renderDetail, detailActions, emptyTitle, emptyDescription, revisionKey = 0, showHeader = true }: {
  endpoint: string;
  eyebrow: string;
  title: string;
  description: string;
  columns: AdminColumn<T>[];
  parseItem: (value: unknown) => T | null;
  filters?: AdminFilterField[];
  getRowKey: (item: T) => string;
  detailTitle: (item: T) => string;
  renderDetail: (item: T) => ReactNode;
  detailActions?: (item: T) => ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  revisionKey?: unknown;
  showHeader?: boolean;
}) {
  const [selected, setSelected] = useState<T | null>(null);
  return <>
    {showHeader ? <AdminPageHeader eyebrow={eyebrow} title={title} description={description} /> : null}
    <AdminListSection<T> endpoint={endpoint} title={title} description="Server records with explicit loading, empty, and failure states." columns={columns} parseItem={parseItem} filters={filters} getRowKey={getRowKey} onSelect={setSelected} emptyTitle={emptyTitle} emptyDescription={emptyDescription} revisionKey={revisionKey} />
    {selected ? <AdminDetailPanel title={detailTitle(selected)} onClose={() => setSelected(null)}><div className="admin-detail-body">{renderDetail(selected)}{detailActions ? <div className="admin-detail-actions">{detailActions(selected)}</div> : null}</div></AdminDetailPanel> : null}
  </>;
}

export type { AdminColumn, AdminFilterField };
