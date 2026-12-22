import { redirect } from "next/navigation";
import { BackendError } from "./errors";
import { requireActiveSeller, requireVerifiedSeller, createUserClient } from "./supabase";

function isAccessFailure(error: unknown) {
  return error instanceof BackendError && ["unauthorized", "unverified", "forbidden"].includes(error.code);
}

function isDisconnected(error: unknown) {
  return error instanceof BackendError && error.code === "not_configured";
}

/** Root dashboard authentication; subscription/account recovery stays reachable. */
export async function requireDashboardSeller() {
  try {
    return await requireVerifiedSeller(await createUserClient());
  } catch (error) {
    // Keep the existing disconnected workspace shell usable for local/UI QA.
    // No seller data is loaded; every commerce API still enforces its own guard.
    if (isDisconnected(error)) return null;
    if (isAccessFailure(error)) redirect("/login?next=/dashboard");
    throw error;
  }
}

/** Commerce pages and APIs require an active, database-verified entitlement. */
export async function requireActiveDashboardSeller() {
  try {
    return await requireActiveSeller();
  } catch (error) {
    if (isDisconnected(error)) return null;
    if (error instanceof BackendError && error.code === "forbidden") {
      redirect("/dashboard/subscription?reason=entitlement");
    }
    if (isAccessFailure(error)) redirect("/login?next=/dashboard");
    throw error;
  }
}
