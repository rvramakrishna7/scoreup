"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/", label: "Home", match: (p: string) => p === "/" || p.startsWith("/dashboard") },
  { href: "/plan", label: "Plan", match: (p: string) => p.startsWith("/plan") },
  { href: "/report", label: "Report", match: (p: string) => p.startsWith("/report") },
] as const;

// One nav: a bottom tab bar under 768 px, inline in the header above (SPEC section 6).
// The review steps belong to no item, so none is highlighted there (S-001).
export function Nav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-white/10 bg-surface/95 backdrop-blur md:static md:border-0 md:bg-transparent md:backdrop-blur-none"
    >
      <ul className="mx-auto flex max-w-md justify-around md:max-w-none md:justify-end md:gap-6">
        {items.map((item) => {
          const active = item.match(pathname);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={pathname === item.href ? "page" : active ? "true" : undefined}
                className={`block px-4 py-3 text-sm font-semibold md:px-0 md:py-1 ${active ? "text-lime" : "text-muted hover:text-white"}`}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
