# Status

Chat language: Hinglish (LOCKED on 2026-12-18)
Lane: New project, steps 1 to 12
Current step: 9 Review and CI for T-010 (PR open, merge waits for the owner: funnel labels and sample counts)
Progress: 44% on main (9 of 26 tasks); 46% when T-010 merges
Gates: G1 2026-12-18 | G2 2026-12-18 | G3 - | G4 -
Merge mode: B (agent merges task PRs into main when CI is green and the review is clean)
Current task: T-010 Funnel query and API
Blocked: T-010 merge waits for the owner's yes on funnel step labels and sample counts (D-041)
Next: T-011 funnel page after T-010 merges. O-9 (Neon) before T-012

## Notes
- Before G3: verify repo rate, band and switch rates, balance transfer fees, dispute rule, Neon restore window (T-021).
- Repo setting `delete_branch_on_merge` is off; the agent merges with `--delete-branch`.
- Known until later tasks: /plan, /report, /funnel, /case-study links return 404.
- Open question for the owner: SPEC section 6 says lime only for the primary button and key rupee number, but the approved mockup v3 also uses lime for the logo "Up", the chip, the active tab and the notice border. The code follows the mockup.
