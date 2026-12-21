"use client";

import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { CheckCircle2, LoaderCircle } from "lucide-react";
import type { IntegrationFailure, IntegrationResult } from "@/lib/auth/contracts";
import { sellerSend } from "@/lib/seller/client";

export type MutationState = {
  status: "idle" | "pending" | "success" | "error";
  error: IntegrationFailure | null;
  data: unknown;
};

export function useSellerMutation<T>(
  path: string,
  method: "POST" | "PUT" | "PATCH" | "DELETE" = "PUT",
  validate?: (data: T) => boolean,
) {
  const [state, setState] = useState<MutationState>({ status: "idle", error: null, data: null });
  const keyRef = useRef("");
  const pendingRef = useRef(false);

  function idempotencyKey() {
    if (!keyRef.current) keyRef.current = window.crypto.randomUUID();
    return keyRef.current;
  }

  async function mutate(body: unknown): Promise<IntegrationResult<T>> {
    if (pendingRef.current) return { ok: false, code: "service_unavailable", message: "This action is already in progress. Please wait for the server response." };
    pendingRef.current = true;
    setState({ status: "pending", error: null, data: null });
    const key = idempotencyKey();
    const result = await sellerSend<T>(path, method, body, key);
    pendingRef.current = false;
    const confirmed = result.ok && result.data !== null && typeof result.data === "object" && (!validate || validate(result.data));
    if (result.ok && !confirmed) {
      const incomplete = { ok: false, code: "invalid_response", message: "The server returned an incomplete confirmation. Your entries are preserved; no change is claimed." } as const;
      setState({ status: "error", error: incomplete, data: null });
      return incomplete;
    }
    if (result.ok) {
      setState({ status: "success", error: null, data: result.data });
      keyRef.current = "";
    } else {
      setState({ status: "error", error: result, data: null });
    }
    return result;
  }

  function resetIdempotencyKey() {
    keyRef.current = "";
  }

  return { ...state, mutate, idempotencyKey, resetIdempotencyKey };
}

export function MutationNotice({ state }: { state: MutationState }) {
  if (state.status === "pending") return <div className="seller-mutation seller-mutation-pending" role="status"><LoaderCircle className="seller-spinner" size={17} aria-hidden="true" />Saving with the server. Your entries remain here.</div>;
  if (state.status === "error") return <div className="seller-mutation seller-mutation-error" role="alert"><strong>Not saved.</strong> {state.error?.message ?? "The server did not confirm the change. Your entries are preserved."}</div>;
  if (state.status === "success") return <div className="seller-mutation seller-mutation-success" role="status"><CheckCircle2 size={17} aria-hidden="true" />The server confirmed this change.</div>;
  return null;
}

export function SubmitButton({ pending, children, className = "", disabled = false }: { pending: boolean; children: ReactNode; className?: string; disabled?: boolean }) {
  return <button type="submit" className={`seller-button seller-button-primary ${className}`} disabled={pending || disabled}>{pending ? <LoaderCircle className="seller-spinner" size={17} aria-hidden="true" /> : null}{children}</button>;
}

export function useIdempotencyKey() {
  const keyRef = useRef("");
  return () => {
    if (!keyRef.current) keyRef.current = window.crypto.randomUUID();
    return keyRef.current;
  };
}
