"use client";

import { useEffect } from "react";

// Sets <html data-hydrated="true"> once React has hydrated. Tests wait for it, so they
// see client-side animations (for example a count-up) and not only the server HTML.
export function HydrationMarker() {
  useEffect(() => {
    document.documentElement.dataset.hydrated = "true";
  }, []);
  return null;
}
