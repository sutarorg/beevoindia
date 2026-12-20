import type { IntegrationFailure } from "./contracts";

export function integrationErrorMessage(result: IntegrationFailure, fallback: string) {
  if (result.code === "not_configured") {
    return "This secure service is not connected yet. No change was made. Please try again when it is available.";
  }
  if (result.code === "network" || result.code === "service_unavailable" || result.code === "invalid_response") {
    return "The secure service could not complete the request. Your entries are preserved; try again.";
  }
  if (result.code === "rate_limited") {
    return "Too many requests. Please wait a little before trying again.";
  }
  return fallback || result.message;
}

export function focusFirstError(errors: Record<string, string>) {
  const first = Object.keys(errors)[0];
  if (!first || typeof document === "undefined") return;
  const element = document.getElementById(first) ?? document.querySelector<HTMLElement>(`[name="${first}"]`);
  element?.focus();
}

export function withNext(path: string, next: string) {
  return `${path}?next=${encodeURIComponent(next)}`;
}
