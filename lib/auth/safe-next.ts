const DEFAULT_FALLBACK = "/onboarding";

function isSafePath(value: string) {
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return false;
  if (/[\u0000-\u001f\u007f]/.test(value)) return false;
  try {
    const decoded = decodeURIComponent(value);
    return !decoded.startsWith("//") && !decoded.includes("\\");
  } catch {
    return false;
  }
}

function resolveInternalNext(value: string | null | undefined, origin: string): string | null {
  if (!value || /[\u0000-\u001f\u007f]/.test(value) || value.includes("\\")) return null;
  try {
    const base = new URL(origin);
    const target = new URL(value, base);
    if (target.origin !== base.origin || !target.pathname.startsWith("/")) return null;

    // Reject encoded slash/backslash variants that can be reinterpreted by a
    // browser or downstream redirect handler.
    const decodedPath = decodeURIComponent(target.pathname);
    if (decodedPath.startsWith("//") || decodedPath.includes("\\")) return null;

    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return null;
  }
}

export function isSafeInternalNext(value: string | null | undefined, origin: string = "https://beevo.in"): boolean {
  return resolveInternalNext(value, origin) !== null;
}

/**
 * Return a path on the current origin only. Absolute same-origin URLs are
 * accepted by the server callback contract, but are reduced to path/search/hash.
 */
export function safeInternalNext(
  value: string | null | undefined,
  fallback: string = DEFAULT_FALLBACK,
  origin: string = "https://beevo.in",
): string {
  const safeFallback = isSafePath(fallback) ? fallback : DEFAULT_FALLBACK;
  return resolveInternalNext(value, origin) ?? safeFallback;
}
