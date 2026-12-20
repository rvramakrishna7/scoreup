import { describe, expect, it } from "vitest";
import { buildIcs, icsFileName } from "./ics";

const NOW = new Date("2026-12-19T06:30:00Z");
const ev = { uid: "p2-c1-2027-01-12", date: "2027-01-12", title: "Pay Card A (ScoreUp reminder)", note: "Mock due date, from the demo; pay; on time" };

describe("buildIcs (RFC 5545)", () => {
  const text = buildIcs(ev, NOW);
  const lines = text.split("\r\n");

  it("is one calendar with one event, CRLF line endings, no bare LF", () => {
    expect(lines[0]).toBe("BEGIN:VCALENDAR");
    expect(lines).toContain("VERSION:2.0");
    expect(lines.filter((l) => l === "BEGIN:VEVENT")).toHaveLength(1);
    expect(text.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(text.replaceAll("\r\n", "")).not.toContain("\n");
  });

  it("is an all-day event on the due date (DTEND is the next day)", () => {
    expect(lines).toContain("DTSTART;VALUE=DATE:20270112");
    expect(lines).toContain("DTEND;VALUE=DATE:20270113");
  });

  it("reminds at 09:00 the day before: 15 hours before the 00:00 start", () => {
    expect(lines).toContain("BEGIN:VALARM");
    expect(lines).toContain("TRIGGER:-PT15H");
    expect(lines).toContain("ACTION:DISPLAY");
  });

  it("has a stable UID, a UTC DTSTAMP and escaped text", () => {
    expect(lines).toContain("UID:p2-c1-2027-01-12@scoreup.demo");
    expect(lines).toContain("DTSTAMP:20261219T063000Z");
    expect(lines).toContain("SUMMARY:Pay Card A (ScoreUp reminder)");
    expect(lines).toContain("DESCRIPTION:Mock due date\\, from the demo\\; pay\\; on time");
  });

  it("keeps every line within 75 octets", () => {
    for (const l of lines) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
  });
});

describe("buildIcs folding with the real EMI title and COPY.md C-109 note", () => {
  const real = {
    uid: "p2-emi-2027-01-05",
    date: "2027-01-05",
    title: "Pay Home loan EMI · Sample Housing Finance (mock) (ScoreUp reminder)",
    note: "Mock due date from the ScoreUp demo. Paying by this date keeps your streak going.",
  };
  const text = buildIcs(real, NOW);
  const lines = text.split("\r\n").filter(Boolean);
  const unfold = (t: string) => t.replaceAll("\r\n ", "");

  it("folds long lines: continuations start with one space, every line within 75 octets", () => {
    expect(lines.some((l) => l.startsWith(" "))).toBe(true);
    for (const l of lines) expect(new TextEncoder().encode(l).length, l).toBeLessThanOrEqual(75);
  });

  it("unfolds back to the exact text, with the 2-byte · intact", () => {
    const u = unfold(text).split("\r\n");
    expect(u).toContain("SUMMARY:Pay Home loan EMI · Sample Housing Finance (mock) (ScoreUp reminder)");
    expect(u).toContain("DESCRIPTION:Mock due date from the ScoreUp demo. Paying by this date keeps your streak going.");
    expect(text).not.toContain("\uFFFD");
  });
});

describe("icsFileName", () => {
  it("is safe and names the item and date", () => {
    expect(icsFileName("Card A", "2027-01-12")).toBe("scoreup-card-a-2027-01-12.ics");
    expect(icsFileName("Home loan EMI · Sample Housing Finance (mock)", "2027-01-05")).toBe(
      "scoreup-home-loan-emi-sample-housing-finance-mock-2027-01-05.ics",
    );
  });
});
