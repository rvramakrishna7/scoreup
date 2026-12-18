import Link from "next/link";

export function NeedPersona() {
  return (
    <div className="flex flex-col items-start gap-4 py-16">
      <h1 className="text-3xl font-black">No borrower picked yet</h1>
      <p className="text-muted">Pick one of the three mock borrowers to see their score in rupees.</p>
      <Link href="/" className="rounded-full bg-lime px-5 py-3 text-sm font-bold text-ink">
        Pick a borrower
      </Link>
    </div>
  );
}
