# Status

Chat language: Hinglish (LOCKED on 2026-12-18)
Lane: New project, steps 1 to 12
Current step: 9 Review and CI for T-003 (PR open)
Progress: 29% on main (2 of 26 tasks); 31% when T-003 merges
Gates: G1 2026-12-18 | G2 2026-12-18 | G3 - | G4 -
Merge mode: B (agent merges task PRs into main when CI is green and the review is clean)
Current task: T-003 app shell and landing
Blocked: none
Next: T-004 dashboard. O-9 (Neon) before T-012

## Notes
- Before G3: verify repo rate, band and switch rates, balance transfer fees, dispute rule, Neon restore window (T-021).
- Repo setting `delete_branch_on_merge` is off; the agent merges with `--delete-branch`.
- Known until later tasks: /dashboard (T-004), /plan, /report, /funnel, /case-study links return 404.
- Open question for the owner: SPEC section 6 says lime only for the primary button and key rupee number, but the approved mockup v3 also uses lime for the logo "Up", the chip, the active tab and the notice border. The code follows the mockup.
