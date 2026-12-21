"use client";

import { useRef, useState } from "react";
import type { AdminFailure, AdminResult } from "@/lib/admin/contracts";
import { adminErrorMessage, adminSend } from "@/lib/admin/client";

export type AdminMutationState<T> =
  | { status: "idle"; data: null; error: null }
  | { status: "pending"; data: null; error: null }
  | { status: "success"; data: T; error: null }
  | { status: "error"; data: null; error: AdminFailure };

/** Pending is locked synchronously; retries reuse a key only for an unchanged payload. */
export function useAdminMutation<T>(path: string, method: "POST" | "PUT" | "PATCH" = "POST", parse?: (value: unknown) => T | null) {
  const [state, setState] = useState<AdminMutationState<T>>({ status: "idle", data: null, error: null });
  const pendingRef = useRef(false);
  const keyRef = useRef("");
  const bodyRef = useRef("");

  async function mutate(body: unknown): Promise<AdminResult<T>> {
    if (pendingRef.current) return { ok: false, code: "service_unavailable", message: adminErrorMessage("service_unavailable") };
    pendingRef.current = true;
    setState({ status: "pending", data: null, error: null });
    const fingerprint = JSON.stringify(body);
    if (!keyRef.current || bodyRef.current !== fingerprint) {
      keyRef.current = window.crypto.randomUUID();
      bodyRef.current = fingerprint;
    }
    const result = await adminSend<T>(path, method, body, keyRef.current, parse);
    pendingRef.current = false;
    if (result.ok) {
      setState({ status: "success", data: result.data, error: null });
      keyRef.current = "";
      bodyRef.current = "";
    } else {
      setState({ status: "error", data: null, error: result });
    }
    return result;
  }

  function reset() {
    if (pendingRef.current) return;
    setState({ status: "idle", data: null, error: null });
    keyRef.current = "";
    bodyRef.current = "";
  }

  return { ...state, mutate, reset };
}
