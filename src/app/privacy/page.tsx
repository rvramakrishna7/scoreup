import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy" };

// PRD section 8 and F8.
export default function PrivacyPage() {
  return (
    <article className="flex max-w-2xl flex-col gap-6 py-8 md:py-14">
      <h1 className="text-4xl font-black tracking-tight">Privacy</h1>
      <p className="text-muted">
        ScoreUp is a demo with mock data. It never asks for your name, phone number, email, PAN
        or credit report, and no Sure action in it sends anything.
      </p>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-bold">In your browser</h2>
        <p className="text-muted">
          Your chosen persona, assumption edits, actions done, streak and a random anonymous id
          are kept in this browser&apos;s localStorage. Clearing site data removes them.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-bold">On our server</h2>
        <p className="text-muted">
          Usage events only, to show a live funnel: the anonymous id, a session id, the event
          name, persona, flow, step, time, and number or choice values. No IP address, no free
          text, and only a device class (mobile or desktop) instead of the browser details. The
          database is hosted in Singapore.
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-bold">How long</h2>
        <p className="text-muted">Events older than 90 days can be deleted.</p>
      </section>
    </article>
  );
}
