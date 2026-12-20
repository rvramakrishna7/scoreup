import { readFileSync } from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { DECISION_LOG_URL, pageMetadata } from "@/config/site";
import { InlineCode } from "@/components/InlineCode";
import { featuredDecisions, parseDecisions } from "@/lib/decisions";
import { CaseStudyMetrics } from "./metrics";

export const metadata: Metadata = pageMetadata("/case-study");

// PRD F9, simple M1 version. Text from docs/COPY.md C-501 to C-512; each section's label is
// its heading. Decisions are read from docs/DECISIONS.md once, at module scope, so the list
// is part of the static shell. The function also runs at request time (bot user agents bypass
// the prerender), so next.config.ts traces the file.
const decisionsMd = readFileSync(path.join(process.cwd(), "docs/DECISIONS.md"), "utf8");
const decisions = parseDecisions(decisionsMd);
// T-026 (D-063): only the featured decisions, in the order DECISIONS.md lists them.
const featured = featuredDecisions(decisionsMd, decisions);
// The intro says "Eight decisions" (COPY.md C-506): a different count must change the copy too.
const FEATURED_COUNT = 8; // the "Eight" in the intro below
if (featured.length !== FEATURED_COUNT) {
  throw new Error(`case study features ${featured.length} decisions, but its intro (COPY.md C-506) says "Eight": change both together`);
}

const SECTIONS = [
  { id: "problem", title: "Problem" },
  { id: "user", title: "User" },
  { id: "decisions", title: "Key decisions" },
  { id: "cut", title: "What we cut and why" },
  { id: "metrics", title: "Metrics" },
  { id: "next", title: "Next steps" },
] as const;

function Section({ id, children }: { id: (typeof SECTIONS)[number]["id"]; children: React.ReactNode }) {
  const title = SECTIONS.find((s) => s.id === id)!.title;
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="flex scroll-mt-20 flex-col gap-3">
      <h2 id={`${id}-heading`} className="text-2xl font-bold tracking-tight">
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function CaseStudyPage() {
  return (
    <article className="flex max-w-3xl flex-col gap-10 py-8 md:py-14 lg:max-w-5xl">
      <h1 className="text-4xl font-black tracking-tight">Case study</h1>

      {/* Laptop (lg): the contents stay in view on the left while the sections scroll. */}
      <div className="flex flex-col gap-10 lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] lg:items-start lg:gap-12">
        <nav aria-labelledby="toc-heading" className="flex flex-col gap-2 rounded-2xl bg-surface p-4 lg:sticky lg:top-6">
          <p id="toc-heading" className="text-sm font-bold">
            On this page
          </p>
          <ol className="stagger flex flex-col gap-1 text-sm">
            {SECTIONS.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="inline-flex min-h-11 items-center underline underline-offset-4 sm:min-h-0">
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="flex min-w-0 flex-col gap-10">
          <Section id="problem">
            <p className="text-muted">A home loan rate is the RBI repo rate plus a spread, and the credit score is one input to that spread. Borrowers rarely see what a few score points are worth in rupees, so they neither improve the score nor ask their lender for a better rate. ScoreUp shows that number and ends every flow in a Sure action.</p>
          </Section>

          <Section id="user">
            <p className="text-muted">Indian home loan borrowers, shown as three mock people: Rohit (680, cards about 70% used, one late payment), Ananya (735, close to the 750 band) and Farhan (728, an error on his report).</p>
          </Section>

          <Section id="decisions">
            <p className="text-muted">Eight decisions that shaped ScoreUp, each with its reason.</p>
            {/* Quoted records, not claims of this page (the F8 rupee check skips them). */}
            <ol data-quoted-record className="stagger flex flex-col gap-3">
              {featured.map((d) => (
                <li key={d.id} data-testid="decision" className="flex flex-col gap-1 rounded-2xl bg-surface p-4">
                  <p className="font-mono text-xs text-muted">
                    {d.id} · {d.date}
                  </p>
                  <p className="font-semibold break-words">
                    <InlineCode text={d.decision} />
                  </p>
                  <p className="text-sm text-muted break-words">
                    <InlineCode text={d.why} />
                  </p>
                </li>
              ))}
            </ol>
            <a href={DECISION_LOG_URL} className="inline-flex min-h-11 items-center self-start text-sm underline underline-offset-4 sm:min-h-0">
              Full decision log on GitHub ({decisions.length} decisions)
            </a>
          </Section>

          <Section id="cut">
            <p className="text-muted">Real bureau pulls, KYC, OTP and login (a demo needs none); sending anything to Sure, a bank or a bureau (every Sure action is a demo); do-it-yourself letters and bank email templates (each flow ends with Sure); a general expense tracker (only card spend matters for utilisation); native apps; payments.</p>
          </Section>

          <Section id="metrics">
            <p className="text-muted">The key conversion is sure_review_requested, a user asking Sure to review their rate.</p>
            <CaseStudyMetrics />
          </Section>

          <Section id="next">
            <p className="text-muted">A PostHog adapter for experiments; an A/B test of the review nudge copy; a funnel summary across flows; one combined funnel request for all flows, to cut reads at higher traffic; Lighthouse mobile 90+; a lawyer&apos;s check of the DPDP Act before any real launch.</p>
          </Section>
        </div>
      </div>
    </article>
  );
}
