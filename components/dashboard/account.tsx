"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import type { SellerAccount, SellerSecurity } from "@/lib/seller/contracts";
import { sellerUpload } from "@/lib/seller/client";
import { isSavedMediaUrl } from "@/lib/seller/media";
import { DashboardPageHeader, SellerBackLink, SellerButtonLink, SellerCheckbox, SellerEmpty, SellerError, SellerField, SellerLoading, SellerPanel, SellerStatus } from "./primitives";
import { useSellerResource } from "./resource";
import { MutationNotice, SubmitButton, useSellerMutation } from "./common-client";

function emptyAccount(): SellerAccount {
  return { name: "", email: "", emailVerified: false, avatarUrl: null, notificationPreferences: { newOrder: false, orderUpdates: false, sound: false } };
}

function isAccountRecord(value: SellerAccount) {
  return typeof value.name === "string" && typeof value.email === "string" && typeof value.emailVerified === "boolean" &&
    Boolean(value.notificationPreferences) && typeof value.notificationPreferences.newOrder === "boolean" &&
    typeof value.notificationPreferences.orderUpdates === "boolean" && typeof value.notificationPreferences.sound === "boolean";
}

function AccountProfileForm({ initial, loaded, loadError, onRetry }: { initial: SellerAccount; loaded: boolean; loadError?: string; onRetry: () => void }) {
  const [account, setAccount] = useState(initial);
  const mutation = useSellerMutation<SellerAccount>("/api/seller/account", "PUT", isAccountRecord);
  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = await mutation.mutate({ name: account.name, email: account.email, avatarUrl: isSavedMediaUrl(account.avatarUrl) ? account.avatarUrl : null });
    if (result.ok && result.data) setAccount((current) => ({ ...current, ...result.data }));
  }
  return <>
    <DashboardPageHeader eyebrow="Settings" title="Account profile" description="Manage the seller identity used by this workspace. Email verification and account access are enforced by the server." actions={<SellerButtonLink href="/dashboard/account/profile-photo" variant="secondary">Profile photo</SellerButtonLink>} />
    {!loaded ? <div className="seller-mutation seller-mutation-error" role="alert"><strong>No saved account profile was loaded.</strong> {loadError ?? "These are unsaved draft values, not verified account data."}</div> : null}
    {loadError ? <button type="button" className="seller-button seller-button-secondary" onClick={onRetry}>Retry loading profile</button> : null}
    <SellerPanel title="Profile details"><form onSubmit={submit} className="seller-narrow-form"><SellerField label="Name" name="account-name" required autoComplete="name" value={account.name} onChange={(name) => setAccount((current) => ({ ...current, name }))} /><SellerField label="Email" name="account-email" type="email" required autoComplete="email" value={account.email} onChange={(email) => setAccount((current) => ({ ...current, email }))} hint="Changing email requires server verification; a saved form is not proof of verification." /><div className="seller-account-status"><SellerStatus tone={account.emailVerified ? "success" : "warning"}>{loaded ? account.emailVerified ? "Email verified" : "Email not verified" : "Verification status unavailable"}</SellerStatus><Link href="/verify-email" className="seller-text-link">Open verification</Link></div><MutationNotice state={mutation} /><SubmitButton pending={mutation.status === "pending"} disabled={Boolean(loadError)}>Save profile</SubmitButton></form></SellerPanel>
    <SellerPanel title="Account boundaries" description="One seller account owns one store."><p>Account, security, and store-settings access remain available when commerce entitlement expires. Commerce features may be restricted until manual renewal is confirmed.</p></SellerPanel>
  </>;
}

export function AccountProfileWorkspace() {
  const resource = useSellerResource<SellerAccount>("/api/seller/account");
  if (resource.status === "loading") return <><DashboardPageHeader eyebrow="Settings" title="Account profile" description="Loading the owner-only account profile." /><SellerLoading label="Loading account profile" /></>;
  return <AccountProfileForm initial={resource.status === "success" ? resource.data : emptyAccount()} loaded={resource.status === "success"} loadError={resource.status === "error" ? resource.error.message : undefined} onRetry={resource.retry} />;
}

export function ProfilePhotoWorkspace() {
  const resource = useSellerResource<SellerAccount>("/api/seller/account");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [confirmedUrl, setConfirmedUrl] = useState<string | null>(null);
  async function upload() {
    if (!file) { setError("Choose a profile photo first."); return; }
    setPending(true); setError("");
    const result = await sellerUpload<{ avatarUrl: string }>("/api/seller/account/avatar", file);
    const avatarUrl = result.ok ? result.data?.avatarUrl : undefined;
    if (result.ok && isSavedMediaUrl(avatarUrl)) { setConfirmedUrl(avatarUrl); setFile(null); setPreview(null); }
    else setError(result.ok ? "The service did not return a confirmed HTTPS or root-relative photo URL. Your selection is preserved." : result.message);
    setPending(false);
  }
  const current = confirmedUrl ?? preview ?? (resource.status === "success" && isSavedMediaUrl(resource.data.avatarUrl) ? resource.data.avatarUrl : null);
  return <><SellerBackLink href="/dashboard/account" label="Back to profile" /><DashboardPageHeader eyebrow="Settings" title="Profile photo" description="Upload a photo only through the authenticated media boundary. A local preview is not a saved photo." />{resource.status === "error" ? <SellerError error={resource.error} onRetry={resource.retry} /> : null}<SellerPanel title="Profile photo"><div className="seller-avatar-editor">{current ? <img src={current} alt="Profile photo preview" /> : <span className="seller-avatar-placeholder" aria-hidden="true">—</span>}<div><label className="seller-file-label" htmlFor="account-avatar">Choose a photo<input id="account-avatar" type="file" accept="image/*" onChange={(event) => { const selected = event.target.files?.[0] ?? null; setFile(selected); setError(""); setConfirmedUrl(null); if (selected) setPreview(URL.createObjectURL(selected)); }} /></label><p className="seller-fine-print">Your selected file remains here if the upload fails.</p><button type="button" className="seller-button seller-button-primary" onClick={() => void upload()} disabled={pending}>{pending ? "Uploading…" : "Upload profile photo"}</button>{error ? <p className="seller-field-error" role="alert">{error}</p> : null}{confirmedUrl ? <p className="seller-mutation seller-mutation-success" role="status">The media service confirmed the photo URL.</p> : null}</div></div></SellerPanel></>;
}

export function SecurityWorkspace() {
  const resource = useSellerResource<SellerSecurity>("/api/seller/account/security");
  return <><SellerBackLink href="/dashboard/account" label="Back to account" /><DashboardPageHeader eyebrow="Settings" title="Security" description="Review verification and session information returned by the server. Password recovery remains a separate verified flow." actions={<SellerButtonLink href="/forgot-password" variant="secondary">Recover password</SellerButtonLink>} />{resource.status === "loading" ? <SellerLoading label="Loading security status" /> : resource.status === "error" ? <SellerError error={resource.error} onRetry={resource.retry} /> : <><SellerPanel title="Account security" description="Security state is not inferred from browser storage."><dl className="seller-definition-list"><div><dt>Email verification</dt><dd><SellerStatus tone={resource.data.emailVerified ? "success" : "warning"}>{resource.data.emailVerified ? "Verified" : "Not verified"}</SellerStatus></dd></div><div><dt>Password changed</dt><dd>{resource.data.passwordChangedAt ? resource.data.passwordChangedAt.slice(0, 10) : "Not recorded"}</dd></div></dl><div className="seller-form-actions"><SellerButtonLink href="/verify-email" variant="secondary">Check email verification</SellerButtonLink><SellerButtonLink href="/forgot-password" variant="secondary">Start password recovery</SellerButtonLink></div></SellerPanel><SellerPanel title="Active sessions" description="Only sessions returned by the authenticated API are listed."><>{resource.data.activeSessions.length ? <div className="seller-table-wrap"><table className="seller-table"><caption>Active seller sessions</caption><thead><tr><th scope="col">Session</th><th scope="col">Last active</th></tr></thead><tbody>{resource.data.activeSessions.map((session) => <tr key={session.id}><td>{session.label}</td><td>{session.lastActiveAt.slice(0, 10)}</td></tr>)}</tbody></table></div> : <SellerEmpty title="No active sessions listed" description="The server returned no session records for this account." />}</></SellerPanel></>}</>;
}

export function NotificationsWorkspace() {
  const resource = useSellerResource<SellerAccount>("/api/seller/account");
  return <><SellerBackLink href="/dashboard/account" label="Back to account" /><DashboardPageHeader eyebrow="Settings" title="Notifications" description="Preferences represent requested delivery pipelines only. A saved preference is not proof that a message was sent, delivered, or read." />{resource.status === "loading" ? <SellerLoading label="Loading notification preferences" /> : resource.status === "error" ? <SellerError error={resource.error} onRetry={resource.retry} /> : <NotificationForm key={resource.data.email} initial={resource.data} />}</>;
}

function NotificationForm({ initial }: { initial: SellerAccount }) {
  const [preferences, setPreferences] = useState(initial.notificationPreferences);
  const mutation = useSellerMutation<SellerAccount>("/api/seller/account/notifications", "PUT", isAccountRecord);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (preferences.sound && !preferences.newOrder) return;
    const result = await mutation.mutate({ notificationPreferences: preferences });
    if (result.ok && result.data) setPreferences((current) => ({ ...current, ...result.data.notificationPreferences }));
  }
  return <SellerPanel title="Delivery preferences" description="Sound is off by default and is only for a genuinely new order request after explicit seller enablement."><form onSubmit={submit} className="seller-narrow-form"><SellerCheckbox label="New order request notifications" name="notification-new-order" checked={preferences.newOrder} onChange={(newOrder) => setPreferences((current) => ({ ...current, newOrder, sound: newOrder ? current.sound : false }))} hint="Only a genuinely new order request; not a sale or payment confirmation." /><SellerCheckbox label="Order updates" name="notification-order-updates" checked={preferences.orderUpdates} onChange={(orderUpdates) => setPreferences((current) => ({ ...current, orderUpdates }))} hint="Status updates only; delivery still depends on the configured pipeline." /><SellerCheckbox label="Optional new-order sound" name="notification-sound" checked={preferences.sound} onChange={(sound) => setPreferences((current) => ({ ...current, sound }))} disabled={!preferences.newOrder} hint="Off by default. Browser autoplay, mute, and reduced-motion preferences still apply. No celebratory sound for failed or unverified payments." /><div className="seller-mutation seller-mutation-pending" role="note">Preferences are drafts until the server confirms them. Saving does not prove delivery.</div><MutationNotice state={mutation} /><SubmitButton pending={mutation.status === "pending"}>Save notification preferences</SubmitButton></form></SellerPanel>;
}
