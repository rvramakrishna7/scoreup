import { expect, test } from "@playwright/test";

// Security headers from SPEC section 9, on every response.
test("security headers are set on the home page", async ({ request }) => {
  const res = await request.get("/");
  expect(res.status()).toBe(200);
  const h = res.headers();

  const csp = h["content-security-policy"] ?? "";
  for (const part of [
    "default-src 'self'",
    "connect-src 'self'",
    "img-src 'self' data:",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
  ]) {
    expect(csp, `CSP should contain ${part}`).toContain(part);
  }
  expect(csp).not.toContain("unsafe-eval");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(h["strict-transport-security"]).toContain("max-age=");
  for (const feature of ["camera=()", "microphone=()", "geolocation=()"]) {
    expect(h["permissions-policy"]).toContain(feature);
  }
  expect(h["x-powered-by"]).toBeUndefined();
});
