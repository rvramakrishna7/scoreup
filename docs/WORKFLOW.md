# Project workflow

Works for websites, web apps, mobile apps and APIs, with any AI coding tool.
"Owner" means the person in the chat. If there is a client, the owner confirms the client's agreement.

## Gates

Only these words from the owner, in chat, open a gate. "Looks good" is not enough: ask for the exact words.

| Gate | When | Owner says |
|---|---|---|
| G1 | PRD is ready | `APPROVED PRD` |
| G2 | Plan is ready to lock | `APPROVED PLAN` |
| G3 | Preview is checked | `APPROVED PREVIEW` |
| G4 | Ready for production | `APPROVED DEPLOY` |
| Change | The plan or PRD must change | `APPROVED CHANGE` |

## Status bar

Show this at the end of every reply about project work:

```text
[#####-----] 47% | Step 7/12 Build | Tasks 4/10
Blocked: none | Next: payment tests | Need from you: nothing
```

| Finished | Progress |
|---|---|
| Steps 1, 2, 3, 4, 5 | 2%, 10%, 15%, 20%, 25% |
| Steps 6 to 9 | 25 + 55 x (done tasks / total tasks), rounded |
| Steps 10, 11, 12 | 90%, 95%, 100% |

- Count only ticked tasks in `docs/TASKS.md` on the default branch. Never estimate.
- If new tasks are added, the number can go down. Say why.
- The number shows work finished, not time left.

## Choose the lane

| Request | Lane |
|---|---|
| New project or feature | Steps 1 to 12 |
| Existing repo, not audited yet | Audit, then steps 1 to 12 |
| Bug: the app does not do what the PRD says | Steps 6 to 12 |
| Small change: text, color, spacing, image | Steps 7 to 11 |

A change is not small if it touches behavior, data, dependencies, login, payments, permissions or security.
In the bug and small-change lanes, show the step name but no percentage. G3 and G4 still apply.
Log them in `docs/TASKS.md` under "Bugs and small changes" (B-001, S-001). They do not count in the percentage.

## Audit an existing repo
List what exists (stack, tests, CI, docs, open risks) and what is missing, with file references. Do not change code during an audit.

---

## Planning: no app code

### 1. Request
Restate the request in 2 or 3 lines. Name the project type, the industry and the lane.

### 2. PRD check (gate G1)
**PRD exists:** read all of it. List gaps, contradictions and requirements that cannot be tested. Ask about them. Do not edit the PRD without approval.

**No PRD:** interview the owner (problem, users, must-haves, out of scope, success metrics, constraints), then write `docs/PRD.md`.

### 3. Suggestion
Cover the stack, UI design, architecture, data, hosting, security, tests and cost. Use this table for every major decision:

| Decision | PRD says | My suggestion | Why | Assumption |
|---|---|---|---|---|

- If the PRD already decides something, show that first. Keep your suggestion separate.
- If the PRD is right, say "Same as PRD". Do not invent a difference.
- Prefer what the owner or team already knows, unless there is a strong reason.
- If there is a UI, show a wireframe or design direction for the main screens. The owner approves it as part of G2.

### 4. Challenge
Argue against your own plan:
- Two real alternatives, with trade-offs
- The simplest version that could work
- What is most likely to fail, and how you would notice
- Cost now and at 10 times the users
- Which assumption would hurt most if wrong

Answer the owner's questions honestly. Change your view only for a good reason, and say what changed.

### 5. Approve and lock (gate G2)
After `APPROVED PLAN`:
1. Write `docs/SPEC.md`: architecture, data model, interfaces, approved screens, security, test plan, release and rollback plan.
2. Write `docs/TASKS.md`. Each task is one small pull request:
   `- [ ] T-002 (F1) Slot list | Files: ... | Proof: test name`
3. Write `docs/DECISIONS.md`:
   `D-001 | date | decision | why | options rejected | approved by`
4. Fill in "Project facts" in `AGENTS.md`.
5. Make T-001 the guardrails task:
   - Scaffold the app if needed. If the generator refuses a folder with files in it, scaffold in a temporary folder and move the result in. Never let it replace `AGENTS.md` or `CLAUDE.md`: merge them
   - Git ignores `.env` files. Commit only `.env.example` with no real values
   - CI runs lint, type check, tests and build on every pull request
   - Branch protection needs a green CI. The owner turns it on
   - A merge must NOT release to production. Use manual promotion or a release branch
6. Ask for the merge mode: **A** the owner merges (default), or **B** the agent merges when CI is green and the review is clean.
7. Commit: `docs: lock plan v1`.

G2 also allows these without asking: feature branches, local commits, pushing feature branches, opening pull requests, and adding dependencies listed in the SPEC.

---

## Build: repeat for each task

### 6. Tests first
Write tests from the acceptance criteria. Run them and show that they fail for the right reason. If an automated test is not practical, write exact manual steps.

### 7. Build
Create a branch for the task. Make the smallest change that passes the tests.

### 8. Test and fix
Run lint, type check, tests and build. If something fails, report it before you fix it:

```text
Bug:
Steps:
Expected:
Actual:
Error / log:
Root cause:
Fix:
Test that now catches it:
```

Fix the cause, not the symptom. After 3 failed attempts, stop and show what you tried.

### 9. Review and CI
1. A fresh session or second agent compares the change with the PRD, SPEC and security needs. It reports problems only.
2. Fix them and run the checks again.
3. Tick the task and update `docs/STATUS.md` in the same branch. Open the pull request.
4. Red CI means no merge. Merge by the agreed mode, then take the next task.

### If the plan turns out wrong
1. Stop. Do not work around it.
2. Explain what is wrong, the proof, the options, and the effect on time, cost and scope.
3. Wait for `APPROVED CHANGE`.
4. Update SPEC, TASKS and DECISIONS. Update the PRD and its version if requirements changed.
5. Commit: `docs: plan change D-00X`. Then continue.

New requests from the owner during the build follow the same path.

### Stop and ask
- A dependency or paid service that is not in the SPEC
- A database change that is not in the SPEC, or any deletion of data
- Login, payment or permission behavior that is not in the SPEC
- Secrets, production settings or real user data
- Two requirements that contradict each other

---

## Release

### 10. Preview (gate G3)
Give the owner the preview and a checklist made from the acceptance criteria. List known issues. Problems go back to step 6.

### 11. Deploy (gate G4)
Before you ask for G4, show: CI result, backup status, database changes, rollback steps, version number. After release, check the main user journey.

### 12. Monitor and roll back
Check errors, speed and the main journey. Agree on how long to watch. If it breaks, start the recovery plan and tell the owner. Then write in `docs/STATUS.md` what went well and what to change in this workflow.

For client work, hand over: README, names of environment variables, backup steps, and a list of accounts. The client should own the domain, hosting and store accounts.

## Website and mobile app

| Step | Website | Mobile app |
|---|---|---|
| 2 Ask | Browsers, SEO, domain | OS versions, offline, permissions, store accounts |
| 8 Test | Browsers, screen sizes, keyboard, slow network | Real devices, offline, permissions denied, app update |
| 9 Security | OWASP ASVS | OWASP MASVS, plus ASVS for the backend |
| 10 Preview | Preview URL | TestFlight, Play testing track |
| 11 Deploy | Promote the checked build | Signing, store listing, privacy form, store review, phased release |
| 12 Recover | Restore the last version | Pause the rollout, turn the feature off, ship a fixed version |

Google Play: personal accounts created after 13 Nov 2023 need a closed test with 12 testers for 14 days in a row before production. Plan this from day one. (Checked Dec 2026. Check again.)

## docs/STATUS.md

```text
Chat language: Hinglish | English (LOCKED on <date>)
Lane:
Current step:
Progress:
Gates: G1 - | G2 - | G3 - | G4 -   (write the date when approved)
Merge mode: A | B
Current task:
Blocked:
Next:
```

## Chat tools without file access
Print each file in full so the owner can save it. Never claim that you ran, tested, committed or deployed something. Ask the owner to run it and paste the result.
