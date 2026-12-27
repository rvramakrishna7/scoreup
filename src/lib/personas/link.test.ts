import { describe, expect, it } from "vitest";
import { personaFromSearch, personaHref, withoutPersonaParam } from "./link";

describe("persona links (D-057)", () => {
  it("builds the dashboard link for a persona", () => {
    expect(personaHref("P2")).toBe("/dashboard?persona=P2");
  });

  it("reads a known persona and ignores unknown or missing ones", () => {
    expect(personaFromSearch("?persona=P1")).toBe("P1");
    expect(personaFromSearch("?persona=P3&x=1")).toBe("P3");
    expect(personaFromSearch("?persona=P9")).toBeNull();
    expect(personaFromSearch("?persona=p2")).toBeNull();
    expect(personaFromSearch("")).toBeNull();
  });

  it("removes only the persona parameter, keeping others and the hash", () => {
    expect(withoutPersonaParam("/dashboard", "?persona=P2", "")).toBe("/dashboard");
    expect(withoutPersonaParam("/dashboard", "?persona=P2&x=1", "#assumptions")).toBe("/dashboard?x=1#assumptions");
  });
});
