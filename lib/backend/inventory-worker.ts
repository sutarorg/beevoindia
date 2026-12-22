import { BackendError } from "./errors";
import { createAdminClient, type DbClient } from "./supabase";

/** A single RPC is one transaction: a crash rolls back unfinished releases. */
export async function processInventoryExpiry(client: DbClient = createAdminClient()) {
  const { data: job, error: startError } = await client.from("job_runs")
    .insert({ name: "inventory_expiry", status: "running", retry_safe: true })
    .select("id").single();
  if (startError || !job?.id) throw new BackendError("service_unavailable", "Inventory expiry could not be recorded.");
  try {
    const { data, error } = await client.rpc("beevo_expire_inventory_reservations", { p_limit: 100 });
    if (error || !data || data.ok !== true || !Number.isSafeInteger(data.expired) || data.expired < 0) {
      throw new BackendError("service_unavailable", "Inventory expiry could not be completed.");
    }
    const { error: finishError } = await client.from("job_runs").update({
      status: "succeeded", ended_at: new Date().toISOString(), result: `Expired reservations: ${data.expired}`,
    }).eq("id", job.id);
    if (finishError) throw new BackendError("service_unavailable", "Inventory expiry result could not be recorded.");
    return { expired: data.expired as number };
  } catch (error) {
    // Do not persist provider errors or sensitive database details.
    await client.from("job_runs").update({
      status: "failed", ended_at: new Date().toISOString(), sanitized_error: "Inventory expiry did not complete or could not be recorded.",
    }).eq("id", job.id);
    throw error;
  }
}
