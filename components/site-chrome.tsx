"use client";

import { usePathname } from "next/navigation";
import { SiteHeader } from "./site-header";
import { SiteFooter } from "./site-footer";

const focusedRoutes = [
  "/signup",
  "/login",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
  "/onboarding",
  "/dashboard",
  "/store",
  "/admin",
] as const;

function isFocusedRoute(pathname: string) {
  return focusedRoutes.some((route) => pathname === route || pathname.startsWith(`${route}/`));
}

export function ConditionalSiteHeader() {
  const pathname = usePathname();
  return isFocusedRoute(pathname) ? null : <SiteHeader />;
}

export function ConditionalSiteFooter() {
  const pathname = usePathname();
  return isFocusedRoute(pathname) ? null : <SiteFooter />;
}
