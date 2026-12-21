import Link from "next/link";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import type { AdminAccessResult } from "@/lib/admin/contracts";

const copy = {
  unauthenticated: { title: "Admin login required", description: "Your session is not authenticated. Return to admin login to continue." },
  unverified: { title: "Email verification required", description: "The verified-email check did not pass. No admin workspace or operational data is available." },
  not_registered: { title: "Administrator access not registered", description: "This account does not have an enabled super_admin registry entry. No access was granted." },
  disabled: { title: "Administrator access disabled", description: "This administrator identity is disabled. Contact an authorized operator through the secure bootstrap process." },
  configuration_error: { title: "Admin access is temporarily unavailable", description: "The server could not verify an enabled super_admin because the secure service is not configured. No admin data or actions are available." },
  registry_unavailable: { title: "Admin registry unavailable", description: "The server could not check the admin registry. Access is denied by default and no operational data was loaded." },
  service_unavailable: { title: "Admin service temporarily unavailable", description: "The secure admin service could not complete the access check. No admin data or actions are available." },
} as const;

export function AdminAccessError({ access }: { access: Exclude<AdminAccessResult, { status: "allowed" }> }) {
  const message = copy[access.status];
  return <section className="admin-access-error"><div className="admin-access-card"><ShieldAlert size={30} aria-hidden="true" /><p className="admin-eyebrow">BEEVO Administration · Access denied by default</p><h1>{message.title}</h1><p>{message.description}</p>{access.correlationId ? <p className="admin-correlation">Request ID: <code>{access.correlationId}</code></p> : null}<div className="admin-access-actions"><Link href="/admin/login?next=/admin" className="admin-button admin-button-primary"><ArrowLeft size={16} aria-hidden="true" />Return to admin login</Link><Link href="/" className="admin-button admin-button-secondary">Back to public BEEVO</Link></div><p className="admin-fine-print">Authorization is determined on the server using the verified Auth identity and exact UUID registry entry. Browser roles, email domains, and hidden URLs are not trusted.</p></div></section>;
}
