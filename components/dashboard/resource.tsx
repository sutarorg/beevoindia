"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { IntegrationFailure, IntegrationResult } from "@/lib/auth/contracts";
import { sellerGet } from "@/lib/seller/client";
import { SellerError, SellerLoading } from "./primitives";

export type ResourceState<T> =
  | { status: "loading"; data: null; error: null }
  | { status: "error"; data: null; error: IntegrationFailure }
  | { status: "success"; data: T; error: null };

/** A small, no-store resource boundary. Loading and errors never become empty data. */
export function useSellerResource<T>(path: string, allowNull = false) {
  const [revision, setRevision] = useState(0);
  const key = `${path}::${revision}`;
  const [result, setResult] = useState<{ key: string; state: ResourceState<T> } | null>(null);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    sellerGet<T>(path, { signal: controller.signal }).then((response: IntegrationResult<T>) => {
      if (!active) return;
      const confirmed = response.ok && (allowNull || response.data !== null && response.data !== undefined);
      const state: ResourceState<T> = confirmed && response.ok
        ? { status: "success", data: response.data, error: null }
        : {
            status: "error",
            data: null,
            error: response.ok
              ? { ok: false, code: "invalid_response", message: "The seller service returned an incomplete response. No records were loaded or changed." }
              : response,
          };
      setResult({ key, state });
    });
    return () => {
      active = false;
      controller.abort();
    };
  }, [key, path, allowNull]);

  const state: ResourceState<T> = result?.key === key
    ? result.state
    : { status: "loading", data: null, error: null };
  return { ...state, retry: () => setRevision((value) => value + 1) };
}

export function ResourceBoundary<T>({
  resource,
  children,
  loadingLabel,
}: {
  resource: ResourceState<T> & { retry: () => void };
  children: (data: T) => ReactNode;
  loadingLabel?: string;
}) {
  if (resource.status === "loading") return <SellerLoading label={loadingLabel} />;
  if (resource.status === "error") return <SellerError error={resource.error} onRetry={resource.retry} />;
  return <>{children(resource.data)}</>;
}
