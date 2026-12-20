import Link from "next/link";
import { Store } from "lucide-react";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={cn("logo-mark", "logo-store-mark", className)}
      role="img"
      aria-label="BEEVO store mark"
    >
      <Store size={23} strokeWidth={2.2} aria-hidden="true" />
    </span>
  );
}

export function Logo({ inverse = false, href = "/" }: { inverse?: boolean; href?: string }) {
  return (
    <Link href={href} className={cn("logo", inverse && "logo-inverse")} aria-label="BEEVO home">
      <LogoMark />
      <span>BEEVO</span>
    </Link>
  );
}
