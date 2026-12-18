// Every page of the app. Layout and reduced-motion tests run on each entry.
// Add a route here in the same PR that adds the page.
export type RouteEntry = {
  path: string;
  // true if the page animates on load, so the motion test expects running animations
  // without reduced motion.
  motionOnLoad: boolean;
};

export const routes: RouteEntry[] = [{ path: "/", motionOnLoad: true },
  { path: "/privacy", motionOnLoad: false }];
