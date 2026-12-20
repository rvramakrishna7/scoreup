import type { Metadata } from "next";
import { pageMetadata } from "@/config/site";

export const metadata: Metadata = pageMetadata("/privacy");

// PRD section 8 and F8.
export default function PrivacyPage() {
  return (
    <article className="flex max-w-2xl flex-col gap-6 py-8 md:py-14">
      <h1 className="text-4xl font-black tracking-tight">Privacy</h1>
      <p className="text-muted">
        ScoreUp is a demo with mock data. It never asks for your name, phone number, email, PAN
        or credit report, and no Sure action in it sends anything to Sure. To show a live
        funnel, it records anonymous usage events, described below.
      </p>

      <div className="stagger flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-bold">In your browser</h2>
        <p className="text-muted">
          Your chosen persona, assumption edits, your demo progress (simulated score, actions
          done, card spends, streak, update count, and whether you asked for a review, an alert
          or dispute help), whether you closed the usage notice, and a random anonymous id are
          kept in this browser&apos;s localStorage. A session id for this tab is kept in
          sessionStorage. Clearing site data removes them.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-bold">In our database</h2>
        <p className="text-muted">
          Usage events only, to show a live funnel: the anonymous id, a session id, the event
          name, persona, flow, step, time, and number or choice values. Our database stores no
          IP address, no free text, and only a device class (mobile or desktop) instead of the
          browser details. It is hosted in Singapore.
        </p>
        <p className="text-muted">
          The hosting provider (Vercel) keeps standard request logs, as every website host does.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-bold">How long</h2>
        <p className="text-muted">Events older than 90 days can be deleted.</p>
      </section>
      </div>
    </article>
  );
}
