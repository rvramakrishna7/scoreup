import type { PersonaId } from "../src/lib/personas/personas";

// Every page of the app. Layout and reduced-motion tests run on each entry.
// Add a route here in the same PR that adds the page.
export type RouteEntry = {
  path: string;
  /** True if the page animates on load without reduced motion (checked by the motion test). */
  motionOnLoad: boolean;
  /** Persona saved in the browser before the page loads, for pages that need one. */
  persona?: PersonaId;
};

export const routes: RouteEntry[] = [
  { path: "/", motionOnLoad: true },
  { path: "/privacy", motionOnLoad: false },
  { path: "/dashboard", motionOnLoad: true, persona: "P2" },
];
