"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Header link that marks itself as the current page. `exact` skips matching child routes. */
export function NavLink({ href, exact = false, children }: { href: string; exact?: boolean; children: ReactNode }) {
  const pathname = usePathname();
  const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`rounded-full px-2.5 py-1.5 text-sm font-medium transition-colors max-[359px]:px-1.5 max-[359px]:text-[13px] sm:px-3 ${
        active ? "bg-surface-sunken text-ink" : "text-muted hover:text-ink"
      }`}
    >
      {children}
    </Link>
  );
}
