# Status

Chat language: Hinglish (LOCKED on 2026-12-18)
Lane: New project, steps 1 to 12
Current step: 9 Review and CI for T-001 (PR open)
Progress: 25% on main (27% when T-001 merges: 1 of 26 tasks)
Gates: G1 2026-12-18 | G2 2026-12-18 | G3 - | G4 -
Merge mode: B (agent merges task PRs into main when CI is green and the review is clean)
Current task: T-001 guardrails
Blocked: T-001 merge waits for (1) O-8 required check `ci` on both rulesets, (2) owner decision on CR-002 (Tailwind package, cacheComponents flags, upgrade rule in AGENTS.md)
Next: after T-001 merges, T-002 finance math. O-9 (Neon) before T-012

## Notes
- Before G3: verify repo rate, band and switch rates, balance transfer fees, dispute rule, Neon restore window (T-021).
- Repo setting `delete_branch_on_merge` is off; the agent merges with `--delete-branch`.
