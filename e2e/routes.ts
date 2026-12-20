import type { PersonaId } from "../src/lib/personas/personas";
import type { StoredState } from "../src/lib/store/state";

// Every page of the app. Layout and reduced-motion tests run on each entry.
// Add a route here in the same PR that adds the page.
export type RouteEntry = {
  path: string;
  /** True if the page animates on load without reduced motion (checked by the motion test). */
  motionOnLoad: boolean;
  /** Persona saved in the browser before the page loads, for pages that need one. */
  persona?: PersonaId;
  /** Extra saved state on top of the persona (for example a simulated score). */
  state?: Partial<StoredState>;
  /** Test id that must be visible before checks run, so a broken seed cannot pass on an empty state. */
  ready?: string;
  /** True if the page has a JS count-up ([data-count-to]) that must run without reduced motion. */
  countUp?: boolean;
  /** True if the page shows a key rupee number ([data-key-number]) on load (owner rule on D-056). */
  keyNumber?: boolean;
};

export const routes: RouteEntry[] = [
  { path: "/", motionOnLoad: true, keyNumber: true },
  { path: "/privacy", motionOnLoad: true },
  { path: "/dashboard", motionOnLoad: true, persona: "P2", ready: "score", countUp: true, keyNumber: true },
  { path: "/review/details", motionOnLoad: true, persona: "P2", state: { score: 752 }, ready: "loan-details" },
  {
    path: "/review/sent",
    motionOnLoad: true,
    persona: "P2",
    state: { score: 752, reviewRequested: true },
    ready: "request-received",
    keyNumber: true,
  },
  // Sample data would need a click; real data on a fresh server shows the empty state or the steps.
  { path: "/funnel", motionOnLoad: true, ready: "funnel-steps" },
  { path: "/plan", motionOnLoad: true, persona: "P2", ready: "plan-actions" },
  { path: "/report", motionOnLoad: true, persona: "P3", ready: "report-items" },
  { path: "/report/issue?item=p3-pl&mark=not-mine", motionOnLoad: true, persona: "P3", ready: "issue-form" },
  { path: "/report/help?item=p3-pl&issue=not-mine", motionOnLoad: true, persona: "P3", ready: "dispute-help", keyNumber: true },
  { path: "/case-study", motionOnLoad: true, ready: "case-study-metrics" },
];
