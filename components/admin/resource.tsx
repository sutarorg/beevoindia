"use client";

import { useEffect, useState } from "react";
import type { AdminFailure, AdminResult } from "@/lib/admin/contracts";
import { adminGet } from "@/lib/admin/client";

export type AdminResourceState<T> =
  | { status: "loading"; data: null; error: null }
  | { status: "error"; data: null; error: AdminFailure }
  | { status: "success"; data: T; error: null };

/** A no-store resource boundary. Loading and errors never become empty data. */
export function useAdminResource<T>(path: string, parse?: (value: unknown) => T | null, revisionKey: unknown = 0) {
  const [revision, setRevision] = useState(0);
  const key = `${path}::${String(revisionKey)}::${revision}`;
  const [result, setResult] = useState<{ key: string; state: AdminResourceState<T> } | null>(null);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    adminGet<T>(path, { signal: controller.signal }, parse).then((response: AdminResult<T>) => {
      if (!active) return;
      const state: AdminResourceState<T> = response.ok
        ? { status: "success", data: response.data, error: null }
        : { status: "error", data: null, error: response };
      setResult({ key, state });
    });
    return () => { active = false; controller.abort(); };
  }, [key, path, parse]);

  const state: AdminResourceState<T> = result?.key === key
    ? result.state
    : { status: "loading", data: null, error: null };
  return { ...state, retry: () => setRevision((value) => value + 1) };
}
