import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { featuredDecisions, parseDecisions } from "./decisions";

// PRD F9: key decisions come from docs/DECISIONS.md (one source, not typed twice).

const FIXTURE = [
  "# Decisions",
  "",
  "Format: `D-000 | date | decision | why | options rejected | approved by`",
  "`/case-study` reads this file, so keep one decision per line.",
  "",
  "D-001 | 2026-12-18 | Responsive web app | One codebase for phone and laptop | Native app | Owner (G1)",
  "D-002 | 2026-12-18 | Mock personas only | Privacy and a safe public demo | Real bureau pull | Owner (G1)",
  "D-010 | 2026-12-19 | Agent choice here | A reason | – | agent, pending owner review (T-015)",
  "",
].join("\n");

describe("parseDecisions", () => {
  it("reads every D- line into its six fields, in file order, and skips the rest", () => {
    expect(parseDecisions(FIXTURE)).toEqual([
      { id: "D-001", date: "2026-12-18", decision: "Responsive web app", why: "One codebase for phone and laptop", rejected: "Native app", approvedBy: "Owner (G1)" },
      { id: "D-002", date: "2026-12-18", decision: "Mock personas only", why: "Privacy and a safe public demo", rejected: "Real bureau pull", approvedBy: "Owner (G1)" },
      { id: "D-010", date: "2026-12-19", decision: "Agent choice here", why: "A reason", rejected: "–", approvedBy: "agent, pending owner review (T-015)" },
    ]);
  });

  it("handles Windows line endings", () => {
    expect(parseDecisions(FIXTURE.replaceAll("\n", "\r\n"))).toHaveLength(3);
  });

  it("fails loudly on a malformed decision line instead of dropping it", () => {
    expect(() => parseDecisions("D-003 | 2026-12-18 | only three fields")).toThrow(/D-003/);
    expect(() => parseDecisions("D-050| 2026-12-19 | a | b | c | d")).toThrow(/D-050/);
    expect(() => parseDecisions("D-051  | 2026-12-19 | a | b | c | d")).toThrow(/D-051/);
  });

  it("the real docs/DECISIONS.md: every D- line parses, ids unique and ascending", () => {
    const md = readFileSync(path.join(process.cwd(), "docs/DECISIONS.md"), "utf8");
    const lines = md.split(/\r?\n/).filter((l) => /^D-\d{3} /.test(l)).length;
    const all = parseDecisions(md);
    expect(all).toHaveLength(lines);
    const nums = all.map((d) => Number(d.id.slice(2)));
    expect(nums).toEqual([...nums].sort((a, b) => a - b));
    expect(new Set(nums).size).toBe(nums.length);
    for (const d of all) expect(d.why.length, d.id).toBeGreaterThan(0);
  });
});

// T-026 (D-063): one line at the top of DECISIONS.md names the decisions the case study features.
describe("featuredDecisions", () => {
  const withLine = (line: string) => FIXTURE.replace("`/case-study` reads this file", `${line}\n\`/case-study\` reads this file`);

  it("returns the featured decisions in the order the line lists them", () => {
    const md = withLine("Featured on the case study: D-010, D-002");
    expect(featuredDecisions(md, parseDecisions(md)).map((d) => d.id)).toEqual(["D-010", "D-002"]);
  });

  it("fails loudly on an id that is not in the log", () => {
    const md = withLine("Featured on the case study: D-002, D-099");
    expect(() => featuredDecisions(md, parseDecisions(md))).toThrow("D-099");
  });

  it("fails loudly on a repeated id or an empty entry", () => {
    const twiceId = withLine("Featured on the case study: D-002, D-010, D-002");
    expect(() => featuredDecisions(twiceId, parseDecisions(twiceId))).toThrow("D-002 is featured twice");
    const empty = withLine("Featured on the case study: D-002, , D-010");
    expect(() => featuredDecisions(empty, parseDecisions(empty))).toThrow("empty entry");
  });

  it("fails loudly when the line is missing or listed twice", () => {
    expect(() => featuredDecisions(FIXTURE, parseDecisions(FIXTURE))).toThrow("Featured on the case study");
    const twice = withLine("Featured on the case study: D-002\nFeatured on the case study: D-010");
    expect(() => featuredDecisions(twice, parseDecisions(twice))).toThrow("Featured on the case study");
  });

  it("the real file features eight decisions, D-053 instead of the outdated D-003", () => {
    const md = readFileSync(path.join(process.cwd(), "docs/DECISIONS.md"), "utf8");
    const ids = featuredDecisions(md, parseDecisions(md)).map((d) => d.id);
    expect(ids).toEqual(["D-002", "D-053", "D-004", "D-006", "D-007", "D-009", "D-010", "D-012"]);
  });
});
