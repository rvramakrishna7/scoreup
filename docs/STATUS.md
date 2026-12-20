# Status

Chat language: Hinglish (LOCKED on 2026-12-18)
Lane: New project, steps 1 to 12
Current step: 6 to 9 Build (M2)
Progress: 74% (24 of 27 tasks; M1 done, G3 passed)
Gates: G1 2026-12-18 | G2 2026-12-18 | G3 2026-12-19 | G4 -
Merge mode: B (agent merges task PRs into main when CI is green and the review is clean)
Current task: T-025 performance budget and persona links (D-057)
Blocked: none
Next: T-025 to T-027; before G4, a list of production changes and rollback steps

## Notes
- T-021 (2026-12-19): repo rate, dispute rule, Neon restore window checked; spreads are labelled assumptions (CR-008); transfer fees not shown as numbers; C-316 to C-319 and the Economic Times stories could not be read and are left out. The DPDP note is a known limit (CR-009, D-055).
- Repo setting `delete_branch_on_merge` is off; the agent merges with `--delete-branch`.
- Open question for the owner: SPEC section 6 says lime only for the primary button and key rupee number, but the approved mockup v3 also uses lime for the logo "Up", the chip, the active tab and the notice border. The code follows the mockup.
- T-023 (2026-12-20): axe (WCAG 2.0 to 2.2 A/AA plus best-practice) found no violations on any route; e2e/a11y.spec.ts now fails on serious or critical ones, on every route and in error, sheet-open and sample-data states. It also checks a visible focus ring on every tab stop (on screen, not covered, changed on focus), keyboard-only paths through activation, review, report and funnel, and screen reader names and values on the score, band bar, meters, streak and funnel chart. B-004 (a flaky nudge test) is open with trace and screenshot capture on.
- T-024 (2026-12-20): laptop (lg) two columns on the dashboard, the review steps (summary left, step panel right, as in mockup v3), the plan and the case study; home cards in one row; other pages stay one column. B-005: Playwright retries 0, 4 local workers, global timeouts.
