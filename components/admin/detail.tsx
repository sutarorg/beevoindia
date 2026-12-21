import type { ReactNode } from "react";

export function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return <div><dt>{label}</dt><dd>{children}</dd></div>;
}

export function DetailList({ children }: { children: ReactNode }) {
  return <dl className="admin-detail-list">{children}</dl>;
}

export function DetailText({ value, fallback = "Not recorded" }: { value: string | null | undefined; fallback?: string }) {
  return <>{value || fallback}</>;
}
