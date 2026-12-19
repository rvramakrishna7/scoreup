// PRD F9: /case-study shows docs/DECISIONS.md, so decisions live in one file (SPEC section 3).
// Format: `D-000 | date | decision | why | options rejected | approved by`, one per line.

export type Decision = { id: string; date: string; decision: string; why: string; rejected: string; approvedBy: string };

export function parseDecisions(md: string): Decision[] {
  return md
    .split(/\r?\n/)
    .filter((line) => /^D-\d{3} /.test(line))
    .map((line) => {
      const f = line.split(" | ").map((s) => s.trim());
      if (f.length !== 6) throw new Error(`${line.slice(0, 5)}: expected 6 fields, found ${f.length}`);
      const [id, date, decision, why, rejected, approvedBy] = f;
      return { id, date, decision, why, rejected, approvedBy };
    });
}
