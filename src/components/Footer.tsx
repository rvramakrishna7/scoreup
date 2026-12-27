import Link from "next/link";
import { brand } from "@/config/brand";

const links = [
  { href: "/funnel", label: "Funnel" },
  { href: "/case-study", label: "Case study" },
  { href: "/privacy", label: "Privacy" },
] as const;

export function Footer() {
  return (
    <footer className="mx-auto flex w-full max-w-6xl flex-col items-center gap-3 px-4 pt-6 pb-24 text-center text-xs text-muted sm:px-6 md:pb-6">
      <nav aria-label="Footer" className="flex gap-5">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className="underline-offset-4 hover:text-white hover:underline">
            {l.label}
          </Link>
        ))}
      </nav>
      <p>{brand.footer}</p>
    </footer>
  );
}
