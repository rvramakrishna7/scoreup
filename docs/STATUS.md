# Status

Chat language: Hinglish (LOCKED on 2026-12-18)
Lane: New project, steps 1 to 12
Current step: DONE (2026-12-27): v1.0.1 live at https://scoreup-sure.vercel.app
Progress: 100% (28 of 28 tasks; T-028 added by D-061; M1 done, G3 passed)
Gates: G1 2026-12-18 | G2 2026-12-18 | G3 2026-12-19, v1.0.0 2026-12-20 | G4 2026-12-20 (v1.0.0), 2026-12-27 (v1.0.1)
Merge mode: B (agent merges task PRs into main when CI is green and the review is clean)
Current task: none
Blocked: none
Next: none (the owner skipped the 1-hour monitoring check; demo)

## Retrospective (step 12, 2026-12-27)
- Went well: tests first and the 10x proof caught real flakes (B-001 to B-008); the masked DB log (B-009) named the production cause (B-010) in one read; Lighthouse 95 to 99 on production.
- To change: check each environment's DATABASE_URL with /api/health before asking for a gate (the G3 API smoke rule now does this); merge release PRs so main and release keep one history (a squash merge into release split them, fixed for v1.0.1 with an "ours" merge, #50); put bookkeeping in the next code PR.
- Releases: v1.0.0 (#42, tag v1.0.0), v1.0.1 (#50, tag v1.0.1; share links on scoreup-sure.vercel.app, #49, D-067). Pre-release audit for v1.0.1: 11 routes x 10 widths (320 to 1920 px), no overflow, no console errors, axe clean.

## Notes
- T-021 (2026-12-19): repo rate, dispute rule, Neon restore window checked; spreads are labelled assumptions (CR-008); transfer fees not shown as numbers; C-316 to C-319 and the Economic Times stories could not be read and are left out. The DPDP note is a known limit (CR-009, D-055).
- Repo setting `delete_branch_on_merge` is off; the agent merges with `--delete-branch`.
- Open question for the owner: SPEC section 6 says lime only for the primary button and key rupee number, but the approved mockup v3 also uses lime for the logo "Up", the chip, the active tab and the notice border. The code follows the mockup.
- T-023 (2026-12-20): axe (WCAG 2.0 to 2.2 A/AA plus best-practice) found no violations on any route; e2e/a11y.spec.ts now fails on serious or critical ones, on every route and in error, sheet-open and sample-data states. It also checks a visible focus ring on every tab stop (on screen, not covered, changed on focus), keyboard-only paths through activation, review, report and funnel, and screen reader names and values on the score, band bar, meters, streak and funnel chart. B-004 (a flaky nudge test) is open with trace and screenshot capture on.
- T-027 (2026-12-20): the share image heading "ScoreUp" is in Montserrat 900 (@fontsource/montserrat, latin WOFF, 19.5 KB); the other lines keep next/og's default Geist Regular (126 KB, passed along because a font list replaces the default). Fonts total about 146 KB, within the 500 KB limit; the image is still prerendered at build time.
- T-026 (2026-12-20): the case study shows the eight featured decisions (D-002, D-053, D-004, D-006, D-007, D-009, D-010, D-012, from the "Featured" line in DECISIONS.md) and links the full log on the release branch. "Lighthouse mobile 90+" stays in the next steps until the production measurement passes (D-063); removing it then is a later small change.
- T-028 (2026-12-20): /review/details, /report and /plan have their h1 in the server HTML, kept as the same element in the same place after hydration (412 and 1440 px, with and without a persona). The plan heading is "Your plan", with "For {name} · mock profile" below it (agent copy, D-061).
- T-025 (2026-12-20, open): built: persona cards are links (D-057); dashboard heading in the server HTML, loading states one screen tall, funnel messages under its heading (D-059). Measured on a local production build only (Lighthouse 13, mobile, 3 runs per page, median; table in the PR). The budget is measured on the public production URL after release (D-060); the task is ticked then.
- T-024 (2026-12-20): laptop (lg) two columns on the dashboard, the review steps (summary left, step panel right, as in mockup v3), the plan and the case study; home cards in one row; other pages stay one column. B-005: Playwright retries 0, 4 local workers, global timeouts.
