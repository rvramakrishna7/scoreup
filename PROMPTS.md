# Prompts for every step

Copy one prompt at a time. Replace text in `<angle brackets>`.
The AI already knows the rules from `docs/WORKFLOW.md`, so the prompts are short.

## Check the setup first

```text
Do not change any file. Which instruction files did you load or read?
List the four gate phrases and the build progress formula.
```
Correct: `APPROVED PRD`, `APPROVED PLAN`, `APPROVED PREVIEW`, `APPROVED DEPLOY`, and 25 + 55 x (done tasks / total tasks).

## Start

**New project, only a message**
```text
Read AGENTS.md and docs/WORKFLOW.md first. Ask me the chat language and wait.
Then start step 1. I have no PRD. The client's message is:
<paste message>
```

**New project, PRD available**
```text
Read AGENTS.md and docs/WORKFLOW.md first. Ask me the chat language and wait.
Then start step 1. The PRD is in <file or paste>.
```

**Existing repo**
```text
Read AGENTS.md and docs/WORKFLOW.md first. Ask me the chat language and wait.
Then audit this repo. Do not change any code. Give proof for every problem
and mark anything unproven as Suspected. Save the result in docs/AUDIT.md.
```

**Continue in a new session**
```text
Read AGENTS.md, docs/WORKFLOW.md and docs/STATUS.md. Show the status bar
and continue from the current step.
```

## Planning

**1. Request**
```text
Do step 1. Tell me what you understood, the project type, the industry
and the lane. No code.
```

**2. PRD check**
```text
Do step 2. If there is a PRD, show me its gaps and contradictions.
If not, interview me with at most 5 questions per message and a default
for each, including questions for this industry. Then write docs/PRD.md.
```
When you agree: `APPROVED PRD`

**3. Suggestion**
```text
Do step 3. Show: Decision, PRD says, My suggestion, Why, Assumption.
Keep what the PRD says separate from your own opinion. If there is a UI,
show a wireframe or design direction for the main screens.
```

**4. Challenge**
```text
Do step 4. Why this approach? Give two real alternatives, the simplest
version that could work, the biggest risk, and the cost now and at 10x users.
Which assumption would hurt us most if it is wrong?
```
Your own challenge:
```text
I doubt <decision> because <reason>. Defend it or change it, with evidence.
```

**5. Approve and lock**
```text
APPROVED PLAN. Merge mode: A. Do step 5: write SPEC, TASKS and DECISIONS,
fill in the project facts in AGENTS.md, make T-001 the guardrails task, and commit.
```

## Build

**6 to 9. One task**
```text
Do steps 6 to 9 for the next open task in docs/TASKS.md. Show the failing
test first and the passing result at the end. Stop only for the
"Stop and ask" list.
```

**6 to 9. All tasks**
```text
Do steps 6 to 9 for all open tasks, one at a time. Stop only for the
"Stop and ask" list, a wrong plan, or a merge that the next task needs.
```

Use these if you want to control each step:

**6. Tests first**
```text
Do step 6 for <T-00X>. Write the tests, run them, and show that they fail
for the right reason. Do not build the feature yet.
```

**7. Build**
```text
Do step 7 for <T-00X>. Make the smallest change that passes the tests.
```

**8. Test and fix**
```text
Do step 8. Run all checks. For each failure, give the full bug report
with root cause, then fix it and run the checks again.
```

**9. Review** (use a new session)
```text
Do the step 9 review for <branch>. Compare it with the PRD, SPEC and security
needs. Report bugs, missing tests and work outside the task, with file and
line. Do not fix anything.
```

## Report a bug

```text
Bug found. Use the bug lane.
Where: <page or screen>
Steps: <1, 2, 3>
Expected: <what should happen>
Actual: <what happened>
Error or screenshot: <paste>
Device or browser: <name and version>
Write a test that fails because of this bug, then fix it.
```

## Small change

```text
Small change: <text, color, spacing or image>. Use the small-change lane.
If it is not really small, stop and tell me why.
```

## The plan is wrong, or I want something new

```text
Stop. Follow "If the plan turns out wrong" for this: <problem or new request>.
Show the proof, options, and effect on time, cost and scope. No code until I approve.
```
When you agree: `APPROVED CHANGE`

## Release

**10. Preview**
```text
Do step 10. Give me the preview and a checklist from the acceptance criteria.
List known issues.
```
When you agree: `APPROVED PREVIEW`

**11. Deploy**
```text
Prepare step 11. Show the CI result, backup, database changes, rollback steps
and version number. Do not deploy yet.
```
When you agree: `APPROVED DEPLOY`

**12. Monitor**
```text
Do step 12. Check errors, speed and the main user journey. Tell me what is
healthy, what is not, and whether we should roll back.
```

## If the AI ignores the workflow

```text
Stop. Read AGENTS.md, docs/WORKFLOW.md and docs/STATUS.md again.
Tell me which rule you broke, what you changed because of it, and how to
undo it. Wait for my answer.
```
