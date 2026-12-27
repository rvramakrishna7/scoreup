import { beforeEach, describe, expect, it } from "vitest";
import { EDIT_MARK, UPDATE_MEASURE, clearAssumptionEdit, markAssumptionEdit, measureAssumptionUpdate } from "./perf";

// B-001: the edit-to-update measure behind the PRD F2 "within 100 ms" check.
describe("assumption update measure", () => {
  beforeEach(() => {
    performance.clearMarks();
    performance.clearMeasures();
  });

  it("measures from the edit to the commit once per edit", () => {
    markAssumptionEdit();
    measureAssumptionUpdate();
    measureAssumptionUpdate(); // a second commit without a new edit adds nothing
    const m = performance.getEntriesByName(UPDATE_MEASURE, "measure");
    expect(m).toHaveLength(1);
    expect(m[0].duration).toBeGreaterThanOrEqual(0);
    expect(performance.getEntriesByName(EDIT_MARK, "mark")).toHaveLength(0);
  });

  it("keeps only the latest measure", () => {
    for (let i = 0; i < 3; i++) {
      markAssumptionEdit();
      measureAssumptionUpdate();
    }
    expect(performance.getEntriesByName(UPDATE_MEASURE, "measure")).toHaveLength(1);
  });

  it("an invalid edit leaves no mark for a later commit to measure from", () => {
    markAssumptionEdit();
    clearAssumptionEdit();
    measureAssumptionUpdate();
    expect(performance.getEntriesByName(UPDATE_MEASURE, "measure")).toHaveLength(0);
  });

  it("a commit with no edit (first render) is not measured", () => {
    measureAssumptionUpdate();
    expect(performance.getEntriesByName(UPDATE_MEASURE, "measure")).toHaveLength(0);
  });
});
