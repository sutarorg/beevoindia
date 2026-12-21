import { BackendError } from "./errors";

/** Provider calls use explicit timeouts and never include credentials in URLs. */
export async function providerFetch(
  input: string | URL,
  init: RequestInit = {},
  timeoutMs = 15_000,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal, cache: "no-store" });
  } catch (error) {
    throw new BackendError("service_unavailable", "A secure provider could not be reached. No change was confirmed.", { cause: error });
  } finally {
    clearTimeout(timer);
  }
}

export function providerError(message = "The secure provider returned an unexpected response. No change was confirmed.") {
  return new BackendError("service_unavailable", message);
}
