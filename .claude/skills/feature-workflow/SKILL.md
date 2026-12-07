---
name: feature-workflow
description: >-
  The standard build loop for a single feature, bugfix, or change that needs a
  plan: plan, ponytail cut gate, TDD, real-world E2E, verify, review, merge.
  Also carries the standing constraints that superpowers and ponytail leave
  unresolved between them — ponytail's UI scope limit, the ponytail re-arm rule,
  the conflict rulings, and test integrity. Use when the user types
  "/feature-workflow", or when starting implementation work where what to build
  is already clear, or for a deliberate file or docs cleanup task. Use "project-workflow" instead when the work is foggy enough
  that you cannot yet name the questions, and it will route back here per slice.
---

# Feature Workflow

Steps 5–12. Numbering continues `project-workflow`'s 1–4, which produces the
spec and slices this loop consumes; entered directly, step 5 is the start.

Superpowers walks the route. Ponytail keeps it from bloating. The constraints
below are where those two disagree, resolved once so no task re-litigates them.

**Read the constraints before step 5. They gate every step after it.**

---

## Constraints

### Ponytail scope: backend open, UI closed

`ponytail` applies fully to backend, server, build, and tooling code — cut
abstractions, dependencies, and files freely there.

It does not get to cut user-facing surface. In UI code, treat these as
explicitly requested, never speculative (ladder rung 1 does not apply):

- loading, empty, and error states
- keyboard navigation, focus order, Escape/Enter handling
- undo and optimistic updates where the surrounding UI already has them
- transitions and states the design system already defines
- the safeguards in **Safeguards by risk** below
- visual quality: layout, spacing, hierarchy, typography, color, responsive
  behavior at each screen width, and everything `design-system/<slug>/MASTER.md`
  (or its page override) defines

Lazy in the UI means *no elements beyond the design and no new components* —
reuse a primitive, reuse a token. A component MASTER.md needs that neither the
codebase nor the stack provides is built once, named in the plan, never swapped
for a plainer control. Never fewer states, a plainer control, or a
looser match to MASTER.md.

Trade UI away for performance only with a measurement showing the current
version is too slow. "It'd be simpler" is not that measurement.

Ponytail 5.3.3 already protects the *design system* ("a house component beats
a native widget") and never cuts accessibility. What it does not cover is rung 1,
which cannot tell a speculative abstraction from a loading state. That is the
gap this closes.

### Safeguards by risk

Expected safeguards are part of the requested feature, not scope expansion.
Match them to what the action can break:

| Action | Required |
|---|---|
| View or navigate | nothing extra |
| Reversible edit | validation with clear messages, loading state, success and failure feedback, double-submit guard |
| Business-record change | the above, plus a permission check and confirmation when it affects other users |
| Destructive or irreversible (delete, deactivate, bulk change) | the above, plus confirmation naming the item and the consequence, Cancel changes nothing, dependents checked (foreign keys, history, audit records) |

- Logout ends the session server-side. Protected pages refuse access after it.
- Harmless actions get no confirmation dialog.
- A control with no working behavior does not ship.
- Delete vs deactivate vs archive, retention, and reactivation are business
  policy. If `spec.md` does not decide them, stop and put them to the user as a
  grilling round (invoke `mattpocock-skills:grilling`). The answer enters
  `spec.md` through `project-workflow` **Amend**. Never pick one yourself.
- New modules, workflows, permissions, reports, or policies are scope
  expansion. They need a story first.
- A shipped feature missing one of these safeguards: report it and propose it
  through `project-workflow` **Amend**, since it changes the story. Do not add it
  inside an unrelated phase.

Each safeguard is an "Accepts when" or "Rejects when" condition of its story, so
the step 5 Test scope assigns it a seam and it is tested there.

### Ponytail re-arm

The `SessionStart` hook injects ponytail's ladder **once per session**. Nothing
re-injects it: `ponytail-mode-tracker.js` re-emits the ruleset only under
`if (isQoder)`, `/ponytail` emits a one-line banner, and `commands/ponytail.toml`
is a one-paragraph paraphrase carrying the ladder without its guardrails —
no "never cut" list (validation, security, accessibility), no "a house component
beats a native widget", no "never lazy about the change itself".

- **Re-arm by invoking the skill** (`ponytail:ponytail`). That is the only thing
  that reloads the full ruleset mid-session. `/clear` and `/compact` re-fire
  `SessionStart`, but re-arm after them anyway: re-arming costs one call, and a
  missed reload costs the rest of the session.
- **Re-arm at step 6, and after every compaction.**
- **Never infer active constraint from `[PONYTAIL]` or `.ponytail-active`.** Both
  read a flag file, not the context. They say `full` in hour three of a session
  where the ladder stopped being read in hour one. The mode did not turn off;
  the rules aged out.

### Resolved conflicts

Fixed rulings. Do not re-decide these per task:

| Conflict | Ruling |
|---|---|
| ponytail's "one runnable check, no frameworks" vs `superpowers:test-driven-development` | **TDD wins.** |
| ponytail rung 1 vs UI surface | **UI wins.** See ponytail scope above. |
| An implementer's "left it per YAGNI" vs a reviewer's finding | **The reviewer wins.** `subagent-driven-development/task-reviewer-prompt.md` is explicit: a stated rationale never downgrades a finding's severity. Ponytail licenses building less, not defending after the fact. |
| ponytail's "no new deps" vs a project with no test runner, E2E driver, or pre-commit hook | **TDD wins.** The first phase that needs them installs them as its first tasks: runner first, then the hook. Step 6 does not cut them. Until then, CLAUDE.md "Test command" reads `none yet, added in Phase <N>` |
| A `mattpocock-skills` skill vs the skill a step names | **The named skill wins.** That plugin (1.3.1) is required. The workflow names `grilling` and `domain-modeling` for `project-workflow` step 1 and every grilling round (step 5, Safeguards by risk, step 8 rule 5, Amend). `wayfinder`, `to-spec`, and `to-tickets` are optional and explicit-invoke. Other skills that auto-invoke overlap steps here: `codebase-design`, `research`, `prototype`, `tdd`, `diagnosing-bugs` (step 7), `code-review` (step 10), `pr` (step 11). Use what the step names, not what fires. |

### Test integrity

A test that has never failed proves nothing. Every level, not just unit tests —
E2E is where green-by-construction hides best.

- **Watch it fail first.** Before calling any test done, break the code it covers
  on purpose — return empty, flip the branch, drop the side effect — and confirm
  it goes red. Still green = decoration; delete or rewrite it.
- **Capture fixtures, don't invent them.** Record one real payload (real API
  response, real session, real upload) from a test environment and commit it.
  Before committing, replace tokens, keys, and personal data with fake values of
  the same shape. Invented fixtures encode assumptions about the data; captured
  ones encode the data.
- **Mock only at the outer boundary** — third-party call, clock, network.
  Anything stubbed between the entry point and the assertion means the stub is
  under test.
- **Hand-derive expected values.** An expectation computed by the code under test
  passes no matter what that code does.

`superpowers:test-driven-development` has this as the Mutation Check
(`writing-good-tests.md`), but scopes it to unit test files. It applies to E2E too.

### Browser automation

`claude-in-chrome` against a live system is a **probe, not a suite** — one-shot,
non-deterministic, real auth and real third-party state. That is its value, and
why anything it catches must become a committed, re-runnable spec. A finding
that lives only in a transcript protects nothing tomorrow.

**Stop at the login wall — never authenticate on the user's behalf.** When a
flow needs credentials, halt and ask the user to log in themselves in that
browser, then continue when they say it is done.

- Do not type credentials from anywhere: the conversation, a `.env`, an
  environment variable, a config file, a password manager, or a previous
  transcript. Finding a working credential is not permission to use it.
- The same applies to MFA codes, SSO redirects, and CAPTCHAs. Hand those back.
- `claude-in-chrome` drives the user's real Chrome, so a manual login costs them
  a few seconds and leaves the session authenticated for every step after.
- After login, don't screenshot or read back pages showing tokens, session
  cookies, or account secrets. A transcript outlives the session.

Testing the login flow *itself* is the one case that needs credentials in the
browser. Use a throwaway test account whose credentials the user supplies for
that purpose — never a real one — and still ask before the first attempt.

**Committed specs authenticate without Claude logging in.** Use one of these,
set up by the user: a saved session state per test role that the user creates
once by logging in (git-ignored, never committed), or the auth provider's
test mode for throwaway test users (for example Clerk test emails with its
fixed code), on a development instance only. The test email and fixed code may
be committed. A secret the mechanism needs comes from a git-ignored env file
the user fills, read by the runner, never typed by Claude. This is not typing
credentials from a config file. Never store real credentials. A driver
with no session or token mechanism (often native), or no test mode: the spec
is marked semi-manual in the results file and the user logs in per run.

Where a project's own instructions name a different driver for its UI, that wins.

---

## Gate

| Situation | Start at |
|---|---|
| Cleanup of files or docs | **Cleanup** below |
| Bug, small fix, or small improvement that changes no story, schema, API, or business rule, and is not a redesign (a new layout or flow for a page or module) | a branch from the default branch, step 6 re-arm (no plan to cut, re-arm only), then steps 7–11 (`systematic-debugging` first for a bug). No roadmap entry. Before step 7, write the step 5 Test scope block once, at the top of `docs/test-results/FIX-<date>-<slug>.md`, where step 8 records the pass, and show its Seams line to the user for approval. A fix that touches UI gets the step 8 visual pass and the user's screenshot approval. Code that breaks an existing "Accepts when" or "Rejects when" condition is a fix. A change to the condition itself is Amend |
| A requirement is added, changed, removed, or conflicts, or a redesign, schema, API, or business-rule change, before, during, or after the build | pause. Run `project-workflow` **Amend**, then go where its table sends you. A change to the NEXT phase resumes at step 5 with the plan revised, not rewritten |
| Spec or plan already decided | step 5. A feature with no roadmap phase gets one first (`project-workflow` step 3), so it has a phase number and a "Shipped as" line |
| Can't yet name the questions | stop — use `project-workflow` |

The first matching row wins.

**Project facts first.** Before step 5, or step 7 on the fix path, read
CLAUDE.md "Project facts". A line still reading `<...>` is unfilled: fill it
from the repo (package scripts, CI config, existing tests), show the user, and
wait for OK. Never run a guessed command or treat the template's example list
as the trust boundaries.

---

## 5. `superpowers:writing-plans` — one plan per slice

Turns "what" into "in what order, touching which files".

Plan the phase marked NEXT in `roadmap.md`, from the stories it covers in
`spec.md`. A bug or a request with no spec plans from the request itself.
Read `GLOSSARY.md` and the ADRs in `docs/adr/` that touch the phase first. The
plan uses the glossary's terms and does not reverse an ADR without an Amend.

Skip `superpowers:brainstorming` if a map or spec already decided it. Keep it for
implementation-level choices nothing has reached yet.

A phase from an Amend starts with the approved change note as its header.

A phase with UI and no `design-system/<slug>/MASTER.md` stops here. A grilling
round (`project-workflow` step 1) generates the design with `ui-ux-pro-max`, the
user approves the preview, and it is persisted before the plan is written.

A phase with UI reads `design-system/<slug>/MASTER.md` and the page override,
and runs `ui-ux-pro-max` with `--stack <stack>` for implementation rules. The
plan names the tokens and components each screen uses.

A phase whose E2E specs need a login lists the user's setup task before step 8:
one saved session or test-mode user per role (see **Browser automation**).

**The plan ends with a Test scope block.** Step 6 cuts against it. Step 8
re-checks it against the real diff and records it.

```
Feature: <phase>, US-<n>, US-<n>
Seams: US-<n> e2e: <conditions> | integration: <conditions> (each seam: catches <what>, misses <what>)
Feature tests: unit and integration for the new code and every integration condition, E2E for US-<n>, US-<n>
Regression E2E: <DONE phase: US specs to rerun, reason> | none, <reason>
System E2E: <CW specs> | none
Full E2E run: yes, <trigger from step 8> | no
```

**Seams: test each condition at the lowest layer that can see it.** A
condition is `e2e` only when it is the story's happy path, or is visible only
through the real UI, real auth, a real process boundary, or a third party.
Everything else is `integration`: the real handler and a real test database,
no browser. That includes most of the step 8 edge-case list. Browser tests are
the slowest and flakiest layer (Google measured 14% of large tests flaky against
0.5% of small ones). Every condition moved down saves runtime and reruns. The
user approves the seams with the plan, so each seam states what it catches and
what it misses. Test names use the `GLOSSARY.md` terms and read as
capabilities ("manager can approve a submitted request"), not as mechanics
("approve calls updateStatus").

## 6. Re-arm ponytail on the plan — the cut gate

**Before any code.** Invoke the skill (`ponytail:ponytail`). Not `/ponytail` — see
**Ponytail re-arm** above for why the command is not equivalent.

Ponytail is already on from the session start; this is not where it activates,
it is where you deliberately re-read it. The plan is where speculative
*implementation* first appears. Cutting a plan step costs nothing; cutting
shipped code costs a rewrite. Brainstorming stays exploratory on purpose —
ponytail is explicit that laziness never shortens comprehension.

Read the plan against the ladder. Kill speculative abstractions, new files, new
deps, config for values that never change. Bounded by **Ponytail scope** above.

## 7. `superpowers:executing-plans` + `superpowers:test-driven-development`

Ponytail stays on as a mode — its minimalism and TDD's "simplest code to pass"
agree, and where they don't, see **Resolved conflicts**.

Bug instead of a plan → `superpowers:systematic-debugging` first.

UI code uses MASTER.md tokens and follows `ui-ux-pro-max` rules, searched one
concern at a time with `--domain ux`. No raw hex or ad hoc spacing in components.

**Pre-commit gate.** A pre-commit hook runs the typecheck (if the language has
one) and the `Test command`, so a failure blocks the commit and the agent sees
it right away, not at step 9. A project without the hook gets it as the
current phase's first task: Husky for JS/TS, `pre-commit` for Python, otherwise
a script in `.git/hooks`. If the full `Test command` takes over about a minute,
the hook runs only the tests related to the staged files, and step 9 still runs
everything. Fix a failing hook. Never bypass it with `--no-verify`.

## 8. Real-world E2E — prove it against the actual system

Read `.claude/skills/e2e-testing/SKILL.md` before running a live pass — it
covers isolation, setup, and teardown for shared environments. If that file is
missing or is still the template placeholder, use the project's own runner
against a real process (driver table below), never against production data.
A read-only check of production that a phase's "Done when" names (open the live
site, call a function that must refuse) is allowed. It creates, changes, and
deletes nothing, and uses no stored credentials.

Unit, lint, and API tests prove the pieces. This proves the *use case*.

**Where the cases come from:** the numbered user stories **this phase covers**
in `spec.md`. One story = one scenario, and each condition the Test scope
tags `e2e` is one assertion in that scenario. Conditions tagged `integration`
were proven in step 7 and are not repeated here. The test matrix is
already written; don't re-invent it at test time. Entered without a spec,
enumerate the user-visible outcomes first. Stories from DONE phases run again
only when **Regression selection** picks them.

**The shape — nothing stubbed between entry and assertion:**

```
captured fixture → the real endpoint/handler → real processing → hand-derived expected output
```

Fixtures, mocking boundary, and the mutation check are in **Test integrity** above.

**Edge cases — enumerate, don't imagine:** empty / zero / one / many · malformed
and wrong-type input · unauthorized and expired auth · slow, failed, and partial
network · duplicate and concurrent submission · unicode, very long strings,
injection-ish payloads · offline or interrupted mid-flow. Each one goes to the
lowest seam that can see it, usually integration.

**Pick the driver by target:**

| Target | Driver |
|---|---|
| Web app | Playwright specs. `claude-in-chrome` only to explore before writing a spec and for the visual pass |
| Desktop / Electron app | Playwright over CDP |
| Native mobile app (Expo, React Native) | Maestro or Detox on an emulator with a dev build. A web build does not prove native behavior (secure storage, deep links, native dialogs). With a web target too: this row for native behavior, the web row only for web-only stories |
| HTTP service, CLI, worker | the project's own runner against a real process |

*Check the project's instruction file first* — some projects forbid one of these
outright, and that overrides this table.

**Test layout.** Follow the project's existing layout if it has one, and keep
the naming:

- `tests/e2e/features/us-<n>-<slug>.*`: one spec per story, holding its
  `e2e`-tagged conditions.
- `tests/e2e/system/cw-<n>-<slug>.*`: one spec per critical workflow in
  `spec.md`. It chains the stories and asserts the hand-offs between them, not
  each story's edge cases again.
- `tests/fixtures/`: captured fixtures shared by both.

"Run a story's spec" means passing its file to the runner
(`tests/e2e/features/us-<n>-*`). In a project with one spec file per app, a
story is a `describe` block named `US-<n>`, run with `--grep "US-<n>\b"` so
US-1 does not also match US-10.

Regression is a selection of feature specs, not a separate suite. A scenario
lives in one spec. Later phases rerun it and never copy it.

A story's behavior runs once, through its committed spec. Write the spec in this
layout and run it with the project's runner. A `claude-in-chrome` probe cannot
be rerun selectively, so use it only to explore before writing the spec, for a
semi-manual login, or for the visual pass. Never use it as a second behavior
pass over a story a spec covers.

The phase that ships a critical workflow's last story writes its system spec.

**Writing specs.** Playwright names are used below. A native driver uses its
equivalent.

- **Tracer bullet first.** A project's first E2E spec is a walking skeleton:
  start the app, authenticate with the saved session, and see one seeded
  record. It must be green before any story spec, so the driver, auth, data,
  and runner are proven once and not debugged inside a story.
- **One spec at a time.** Write one story's spec, run it, run the mutation check
  (Test integrity), and only then write the next. Never write every spec and
  then run them.
- **Locators the user sees.** Use `getByRole`, `getByLabel`, and `getByText`.
  Use `data-testid` only when there is no user-facing handle. Never use CSS or
  XPath tied to layout, because a refactor breaks those without changing
  behavior.
- **Assert the outcome, not a proxy.** Assert what the story names, such as the
  row in the table or the value after a reload. A URL change, a toast, an HTTP
  200, or a spinner disappearing is a proxy. Use auto-retrying assertions
  (`await expect(locator).toHaveText(...)`), never a one-shot `isVisible()` or a
  fixed sleep.
- **Each spec owns its data.** Create data through the API or a seed function in
  `beforeEach`, not through the UI, unless the UI is what is under test. Use
  unique names (`US-<n>-<random>`). No spec depends on another spec's data or
  order. This is what lets the suite run with `fullyParallel: true`.
- **No real third party in a committed spec.** Serve a captured fixture at the
  network boundary (`page.route`), or use the service's sandbox. Real
  third-party behavior is checked by a probe or by the `e2e-testing` live pass.

**Speed: the loop while writing and fixing.**

- Run one story's spec (see **Test layout**), and after a failure run
  `--last-failed`. Never run the full suite to check one fix.
- Use `--reporter=line`, plus `trace: 'retain-on-failure'` and
  `screenshot: 'only-on-failure'`. Read the trace before editing.
- Sessions come from **Browser automation**. With auth test mode, one setup
  project creates a session per role each run. With a user-created saved
  session, specs reuse that file and nothing logs in. Either way only the login
  spec logs in through the UI, with the throwaway test account.
- Keep `retries: 0` locally so flakes show. CI may use 1. A test that passed
  only on retry is listed as flaky in the results file and fixed in this
  change, never ignored.

**Visual pass** (any change that touches UI: phase, fix, or cleanup).
Screenshot each changed screen at each width in the spec's Design references,
in a real browser. Check it against MASTER.md (or the page override) and the
`ui-ux-pro-max` checklist for the target: web uses `references/quick-reference.md`
§1–§3, §5, §6, and §8, native uses the Pre-Delivery Checklist in
`references/pro-rules.md`. A printed output is exported to PDF and compared with
its reference file. Findings are fixed in this change. The results file lists
the screens checked and links the screenshots. The user approves them before
step 11.

**Screenshot baselines.** After the user approves, each screen at each width
becomes a committed screenshot assertion (Playwright `toHaveScreenshot`, or the
native driver's equivalent) in the spec of the story that ships the screen.
Regression selection reruns them like any spec, so the visual pass is never
redone by hand. A change to MASTER.md tokens, a shared stylesheet, or a shared
UI component reruns every screenshot assertion. A baseline is updated only for
an intended change the user approved, never to get green.

**Regression selection.** Before running anything from a DONE phase:

1. `git diff --name-only <base>...HEAD` lists the changed files, where `<base>`
   is the branch the phase started from. The hunk headers of
   `git diff -U0 <base>...HEAD` name the function above each hunk, so for added
   lines read the hunk to name their function. In a new file every
   export counts as changed. Ignore headers that name only an import line.
   Skip generated files (codegen) and walk from the source they come from.
2. Grep the callers of what changed, and their callers, until you reach a name
   a "Shipped as" entry lists. Grep the call form (qualified name such as
   `api.users.store`, route path, or string key), not the bare name. A
   file-routed screen has no importers, so its file is the match. Match the changed files and every changed or
   calling function, component, and table name against each DONE phase's
   "Shipped as" entries in `roadmap.md`. When an entry names functions or
   components, match those names, not the whole file. A directory entry matches
   only through the names it lists. A schema change matches every phase whose
   `Tables:` lists the changed table.
3. Matched phases give their US numbers, which give their feature specs. Run
   those, plus every system spec whose workflow includes a matched story, plus
   every spec that uses a test helper or selector bound to changed UI.
4. A DONE phase that is not selected is listed in the results file with its
   reason, for example "no shared files or tables".
5. If the impact cannot be bounded (shared config, dynamic dispatch, a write
   whose readers grep cannot find), run the full E2E suite.

**Full E2E suite** (`Full E2E command` in CLAUDE.md "Project facts") runs when:

- the merged phase completes a `## Part` of `roadmap.md`, or before a release
- the diff changes a schema or migration, the auth provider, session handling,
  or a permission rule (not every function that reads the current user), a dependency
  version, a business rule, or a function or component named (directly
  or through its callers) in the "Shipped as" of two or more phases. A name a
  later phase re-ships counts as one phase here
- Regression selection cannot bound the impact

Otherwise it does not run.

**When an E2E test fails.** **REQUIRED SUB-SKILL:** `superpowers:systematic-debugging`.
Its root-cause phases, its stop after 3 failed fixes, and its
`condition-based-waiting.md` for timing apply here.

1. Read the output, logs, browser console, and any screenshot or trace before
   editing anything.
2. Classify the failure: app bug, wrong test assumption, broken test script,
   environment or config, test data or fixture, timing, external service.
3. Rerun once, only to tell flaky from deterministic. A rerun is never the fix.
4. Environment, external service, or isolation failure: stop and report. Do not
   change app code for it.
5. Changing a test's expected result requires the US condition that justifies
   it. If the spec is ambiguous, ask a grilling round (invoke
   `mattpocock-skills:grilling`).
   An answer that changes a story goes through Amend. Never weaken an assertion, delete a case,
   or loosen a wait to get green.
6. After the fix, rerun the failed spec plus the specs Regression selection
   picks for the files the fix touched.
7. Root cause not established: stop and report the evidence and the hypotheses
   already ruled out.

**A stop blocks the phase.** Any stop in step 8 (items 4 and 7, a missing login
setup, screenshots not yet approved) writes `BLOCKED: <reason>` as the first
line of the results file. Steps 10–12 do not start until step 8 is green and
the user approved the screenshots. Remove the line then.

**Record the pass** in `docs/test-results/PHASE-<N>-TEST-RESULTS.md`, once:
date, driver, the runner's summary pasted as output (not pass/fail retyped per
assertion), the Test scope as "as planned" or only what differed from the step 5
block, DONE phases skipped and why, and by hand only failures, their root cause,
and anything left behind. Step 12 links it from `roadmap.md` and does not copy
it. `git check-ignore docs/test-results/`
must print nothing. Playwright's default `test-results` ignore entry also matches
it, so anchor that entry as `/test-results/`.

`superpowers` 7.0.0 has zero E2E or browser coverage; all 15 skills assume a fast
unit runner. This step is not duplicating an existing skill.

## 9. `superpowers:verification-before-completion`

Evidence before assertions. Run the full `Test command` from CLAUDE.md "Project
facts" (the fast unit and integration suite) every phase, whatever step 8
selected, and every other check. Read the output, then claim done. E2E runs
only as step 8 decided.

## 10. Review: complexity, then correctness, then security

`/ponytail-review` → `/code-review` → `/security-review`. That order — deleting
code first means less to review, and security audits the shape that actually
ships rather than one two passes are about to change.

The three scopes overlap only on simplification, so skipping one leaves a real
gap. When `/code-review` repeats a simplification finding `/ponytail-review`
already raised, act on it once:

| Pass | Covers | Explicitly excludes |
|---|---|---|
| `/ponytail-review` | over-engineering, dead flexibility | correctness, security, performance |
| `/code-review` | correctness bugs, reuse/simplification/efficiency | security |
| `/security-review` | injection, authn/authz, secrets, crypto, input validation, TOCTOU, deserialization, XSS, supply chain | DoS, rate limiting, resource exhaustion |

**Gate the security pass, don't always-run it.** Three review passes on a CSS
tweak is what ponytail exists to prevent. Run it when the diff touches any of:

- auth, sessions, tokens, or permission checks
- input parsing, deserialization, or file/path handling
- shell or SQL construction, or anything building a command string
- crypto, secrets, or credential storage
- a network-facing handler, or a new dependency

Extend that list with the "Trust boundaries" line in CLAUDE.md "Project
facts". In an app that talks to remote
hosts, that includes anything crossing the wire, running over SSH, or spawning a
user-supplied binary.

If in doubt, run it — ponytail is explicit that security measures are never
simplified away.

**All three report; none applies.** The built-in `/simplify` covers the same
complexity hunt as `/ponytail-review` but applies its fixes in the same pass,
landing changes in the tree before you have read them. Report-then-decide is the
point. Same reason `/code-review` runs without `--fix`.

**UI review pass** when the diff touches UI: after `/code-review`, check the
changed screens against the `ui-ux-pro-max` priority table (accessibility,
touch, layout, typography and color, forms, navigation) and MASTER.md. It
reports only. A `/ponytail-review` finding that removes a UI state or a design
element is rejected under **Ponytail scope**.

**Spec coverage.** Before step 11, list each "Accepts when" and "Rejects when"
condition in scope next to the test that asserts it (file and test name), at
its tagged seam. A third-party condition the committed spec can only fake cites
its `e2e-testing` live-pass entry in the results file. A condition with no
assertion blocks step 11.

Pair with `superpowers:receiving-code-review` when acting on findings — it holds
the YAGNI-defense procedure (grep for real usage before implementing a
reviewer's suggestion).

**Re-verify after fixes.** A finding applied here changes code steps 8 and 9
already passed. Rerun step 9 and the specs Regression selection picks for the
files the fix touched, update Spec coverage, and get a changed screen's
screenshots approved again. Append the reruns to the results file.

## 11. `superpowers:finishing-a-development-branch`

Merge locally or open a PR, decided once. Start only when the results file has
no `BLOCKED` line and step 10's reruns are green. A change that touches UI
merges only after the user approved its screenshots.

## 12. Roadmap

Runs once the merge exists. Merged locally: now. Merged through a PR: when the
user reports the merge, or at the next session's start if `git log <default>`
shows it. If the merged work completes the phase marked NEXT, apply the roadmap
rule in CLAUDE.md. Otherwise skip. Commit the roadmap edit on the default
branch as `roadmap: Phase <N> DONE`. If the default branch rejects direct
pushes, open it as its own PR. If a test deployment now exists and
`.claude/skills/e2e-testing/SKILL.md` is still the placeholder, tell the user to
replace it (the workflow template's guide.md, Part 1 Step 4).

---

## Cleanup — a separate task, never inside a phase

During steps 5–12, files unrelated to the phase stay as they are. Note them for
a cleanup task.

1. `/ponytail-audit` lists candidates. It reports and changes nothing.
2. For each candidate, grep its references across source, tests, config, build
   scripts, and CI. `git ls-files` and `.gitignore` separate source from
   generated output. A file name or an apparent lack of use is not evidence.
3. Never candidates: `spec.md`, `roadmap.md`, `CLAUDE.md`, `GLOSSARY.md`,
   `design-system/`, screenshot baselines, `docs/test-results/`,
   ADRs, config, and fixtures a spec still references.
4. Present the list with the evidence per file. Delete or move only what the
   user approves, in one commit on its own branch. Move a file only when its
   location breaks a stated convention.
5. Then steps 8 to 11, as for any change. Its Test scope is "Regression
   selection only", written at the top of `docs/test-results/CLEANUP-<date>.md`,
   where step 8 records the pass.

---

## Failure modes

- **Ponytail on UI with no scope rule.** Rung 1 reads a loading state as
  speculative and deletes it.
- **UI with no design reference.** Tests pass and the screen still looks wrong.
  MASTER.md and the visual pass catch it.
- **Trusting the badge.** `[PONYTAIL]` reads the flag file, not the context.
  Re-arm; never infer.
- **An E2E test nobody watched fail.** Green-by-construction hides best at this level.
- **Reaching for `/simplify` at step 10.** It applies what it finds. Read first.
- **Rerunning every DONE phase's E2E.** Regression selection decides. Skipped
  phases are listed with a reason.
- **Test-fix-rerun loop.** Classify and find the root cause first. Three failed
  fixes means stop and report.
