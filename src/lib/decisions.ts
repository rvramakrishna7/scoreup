// PRD F9: /case-study shows docs/DECISIONS.md, so decisions live in one file (SPEC section 3).
// Format: `D-000 | date | decision | why | options rejected | approved by`, one per line.

export type Decision = { id: string; date: string; decision: string; why: string; rejected: string; approvedBy: string };

export function parseDecisions(md: string): Decision[] {
  return md
    .split(/\r?\n/)
    .filter((line) => /^D-\d/.test(line)) // a bad separator throws below, never drops a line
    .map((line) => {
      const f = line.split(" | ").map((s) => s.trim());
      if (f.length !== 6 || !/^D-\d{3} \| /.test(line)) {
        throw new Error(`${line.slice(0, 5)}: expected "D-000 | " and 6 fields, found ${f.length}`);
      }
      const [id, date, decision, why, rejected, approvedBy] = f;
      return { id, date, decision, why, rejected, approvedBy };
    });
}

// T-026 (D-063): DECISIONS.md names the decisions the case study features in one line near
// the top: "Featured on the case study: D-002, D-053, ...". A missing, doubled or unknown
// entry fails the build instead of silently showing fewer decisions.
const FEATURED = "Featured on the case study:";

export function featuredDecisions(md: string, all: Decision[]): Decision[] {
  const lines = md.split(/\r?\n/).filter((l) => l.startsWith(FEATURED));
  if (lines.length !== 1) throw new Error(`expected one "${FEATURED}" line, found ${lines.length}`);
  return lines[0]
    .slice(FEATURED.length)
    .split(",")
    .map((s) => s.trim())
    .map((id, i, ids) => {
      if (!id) throw new Error(`empty entry in the "${FEATURED}" line`);
      if (ids.indexOf(id) !== i) throw new Error(`${id} is featured twice`);
      const d = all.find((x) => x.id === id);
      if (!d) throw new Error(`${id} is featured but not in the decision log`);
      return d;
    });
}
