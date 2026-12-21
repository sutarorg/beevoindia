"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

/** High-risk actions use an alertdialog with focus containment and a safe initial focus. */
export function AdminDialog({ open, title, description, onClose, busy = false, children }: { open: boolean; title: string; description: string; onClose: () => void; busy?: boolean; children: ReactNode }) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  const busyRef = useRef(busy);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);
  useEffect(() => { busyRef.current = busy; }, [busy]);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const panel = panelRef.current;
    const initial = panel?.querySelector<HTMLElement>("[data-admin-dialog-cancel]") ?? panel?.querySelector<HTMLElement>("button, input, select, textarea, a[href]");
    initial?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !busyRef.current) { event.preventDefault(); onCloseRef.current(); return; }
      if (event.key !== "Tab" || !panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])"));
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      document.removeEventListener("keydown", onKeyDown);
      previous?.focus();
    };
  }, [open]);

  if (!open) return null;
  return <div className="admin-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}><div ref={panelRef} className="admin-dialog" role="alertdialog" aria-modal="true" aria-labelledby="admin-dialog-title" aria-describedby="admin-dialog-description"><div className="admin-dialog-header"><div><p className="admin-eyebrow">Confirmed intervention required</p><h2 id="admin-dialog-title">{title}</h2><p id="admin-dialog-description">{description}</p></div><button ref={closeRef} type="button" className="admin-icon-button" onClick={onClose} disabled={busy} aria-label="Close confirmation dialog"><X size={20} aria-hidden="true" /></button></div>{children}</div></div>;
}
