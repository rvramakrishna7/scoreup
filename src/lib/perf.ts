// PRD F2: the rupees update within 100 ms of an assumption edit. The page measures it
// itself, from the edit handler to the commit of the new numbers (before paint), so the
// e2e check does not count browser automation or scheduling outside the update (B-001).
export const EDIT_MARK = "assumption-edit";
export const UPDATE_MEASURE = "assumption-update";

/** An edit that does not apply (invalid value) commits nothing, so its mark is dropped. */
export function clearAssumptionEdit() {
  performance.clearMarks(EDIT_MARK);
}

export function markAssumptionEdit() {
  performance.clearMarks(EDIT_MARK);
  performance.mark(EDIT_MARK);
}

export function measureAssumptionUpdate() {
  if (performance.getEntriesByName(EDIT_MARK, "mark").length === 0) return;
  // Keep only the latest measure, so the entries do not grow for the whole session.
  performance.clearMeasures(UPDATE_MEASURE);
  performance.measure(UPDATE_MEASURE, EDIT_MARK);
  performance.clearMarks(EDIT_MARK);
}
