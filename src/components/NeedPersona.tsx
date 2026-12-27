import Link from "next/link";

// headingLevel 2 when the page already has its own h1 (the dashboard, T-025). It is then
// smaller than the h1, so the server-rendered h1 stays the page's largest text (its LCP).
export function NeedPersona({ headingLevel = 1 }: { headingLevel?: 1 | 2 }) {
  const Heading = headingLevel === 1 ? "h1" : "h2";
  return (
    // Tall enough that the footer starts just below the fold (a screen minus the site header),
    // as during the loading state before it, so the footer does not jump into view when this
    // replaces it (layout shift, T-025).
    <div
      className={`flex min-h-[calc(100svh-3.5rem)] flex-col items-start gap-4 ${headingLevel === 1 ? "py-16" : "py-6"}`}
    >
      <Heading className={headingLevel === 1 ? "text-3xl font-black" : "text-xl font-bold"}>No borrower picked yet</Heading>
      <p className="text-muted">Pick one of the three mock borrowers to see their score in rupees.</p>
      <Link href="/" className="rounded-full bg-lime px-5 py-3 text-sm font-bold text-ink">
        Pick a borrower
      </Link>
    </div>
  );
}
