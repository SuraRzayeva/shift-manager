# PLAN: implementation order

Build order and checkpoints for [SPEC.md](./SPEC.md). Section numbers refer to SPEC.md and
are not restated here — read the section, then build it. Where this plan and the spec
disagree, the spec wins; if the spec is wrong, it gets fixed there first (CLAUDE.md).

## Starting state

Present today: `src/ui/tokens.ts` (already carries the §8.1 `preferred` and `short`
values), empty `src/{domain,data,ai,screens}/`, empty `__tests__/`, default Expo `App.tsx`,
`jest` + `ts-jest` in `devDependencies`, `tsconfig.json` extending `expo/tsconfig.base`
with `strict`.

Absent: all three items in §11. So nothing can be verified until step 1 lands.

## Ordering principle

Bottom-up through the layers in §3, because the test that decides the seed numbers
(`seed.test.ts`, §10) is an integration test over §4.3 and §4.5 and cannot be written
before they exist. Three consequences fix the order:

- **Domain complete before `src/data/`** — §5.1's headcounts are an output of §10's demo
  invariant, not an input to it.
- **`seed.ts` before `src/ai/`** — `fakeParser` (§6.1) reads `DEMO_SUBMISSIONS` from §5.1.
- **`src/ui/` is off the critical path** — §3 forbids it from importing domain, so step 10
  has no dependency on steps 2–9 and can move earlier if convenient.

One commit per step. `npm run verify` green at the end of every step, not just at
checkpoints. Checkpoints are the points where the output gets shown and the work pauses
for review.

---

## Steps

### 1. Toolchain + the first domain file — §11, §2, §4.1

All three §11 items, `types.ts`, `week.ts`, `week.test.ts`. Bundled because `jest` exits
non-zero with no tests found, so the config and the first test have to land together for
the first verify to mean anything.

> **Checkpoint A — first green `npm run verify`.** Establishes the loop every later step
> depends on.

### 2. `parseWire.ts` — §4.2

Test row `parseWire.test.ts` in §10 — all six failure shapes, not just the happy path.
Depends only on §2, so it could go anywhere; early because it is the §7 scoring gate and
the most-referenced function in the spec.

### 3. `availability.ts` — §4.4

Test row `availability.test.ts` in §10. Depends on §4.1, §4.2's output type.

### 4. `allocate.ts` — §4.3

The largest step: `allocate`, `computeGaps`, `orderSlotsByScarcity`, `compareCandidates`,
plus the thirteen assertions in §10's `allocate.test.ts` row. Build `compareCandidates`
and `orderSlotsByScarcity` first and test them directly — `allocate` is then a loop over
two tested primitives.

> **Checkpoint B — the allocator.** Determinism (§10: same input twice → deep-equal),
> all three `GapReason`s reachable, manager never assigned, pinned rows never moved.

### 5. `roster.ts` — §4.5

Test row `roster.test.ts` in §10. Note the three behaviours that exist specifically to
keep screens dumb and are therefore tested here rather than trusted: `pinnedFor` (#11),
`assignmentsVisibleTo` (#31), and `explanation` clearing (#29).

### 6. `amend.ts` — §4.6

Test row `amend.test.ts` in §10. Depends on §4.4 and §4.5.

> **Checkpoint C — domain complete.** Every function in §4 has a test in `__tests__/`
> (CLAUDE.md). Everything after this point is wiring and pixels; the business logic is
> finished and frozen.

### 7. `seed.ts` + the demo invariant — §5.1, §10 (`seed.test.ts`)

Write `seed.test.ts` first, then tune the §5.1 numbers until it passes. §5.1 says the
numbers are tuned during implementation and that this test is the guard — so the test is
the spec here, and it is written before the data it constrains.

> **Checkpoint D — the demo invariant, and the riskiest step in the plan.** See risk 2.

### 8. `storage.ts` — §5.2

The only AsyncStorage surface. Not domain, so no test is required by CLAUDE.md and none is
added — §12 puts retry and conflict handling out of scope, which is most of what there
would be to test.

### 9. AI seams and fakes — §6.1, §10 (`fakeAi.test.ts`)

`parser.ts`, `explain.ts`, `fakeParser.ts`, `fakeExplainer.ts`, `index.ts`. Live files are
**not** written here — they are step 14. `createAiClients()` returns the fakes for now,
with the live branch stubbed so the switch is a one-file change later (§6.1 table).

> **Checkpoint E — the app has everything it needs, offline and keyless.** Every
> non-visual dependency of §9 now exists.

### 10. `src/ui/` — §8

Audit `tokens.ts` against §8.1 (it looks compliant already — confirm, don't rewrite), then
the five components in §8.3. Constraints to honour as written: colour never alone (§8.2),
48pt minimum, grid scrolls rather than compresses.

### 11. Screens and `App.tsx` — §9, §9.1

Read <https://docs.expo.dev/versions/v57.0.0/> before this step, per AGENTS.md — this is
the first step that touches the Expo/RN API surface at all, and it touches all of it.
`Nav` union first, then `LoadingScreen` → `LaunchScreen` → employee screens → manager
screen, so the app boots and navigates before any screen has content.

> **Checkpoint F — the app runs.** `npx expo start`, launch screen shows four entry
> points, every screen reachable and back-to-launch works. `npm run verify` still green.

### 12. Walk the demo — §14.2, §14.4, §9.1

Acts 1 and 2 end to end with `EXPO_PUBLIC_MODEL_API_KEY` unset, then Reset, then the
determinism check.

> **Checkpoint G — done, except what §13 blocks.** §14.1, §14.2 and §14.4 all pass.
> Report state: complete and demoable keyless; §14.3 outstanding by design.

### 13. Eval — §7

Needs an API key and a decision about spend (~180 calls, §7.1), so it does not start
without a go-ahead. Order inside the step: `cases.ts` (§7.4 — the hand-labelling is the
real cost) → `run.eval.ts` → apply the §7.2 gate → score §7.3. `npm run verify` must stay
offline and keyless throughout (§7).

### 14. Live provider pair — §6.2–6.4, §7.5, §13, §14.3

Only after step 13 has a winner: `modelConfig.ts`, `liveParser.ts`, `liveExplainer.ts`,
the §7.5 write-ups in both places, then the §14.3 keyed and airplane-mode check.

---

## Risks, in the order they surface

1. **Step 1 — `ts-jest` 29 against `jest` 30 and TypeScript 6.** Untested combination in
   this repo. §11 asserts nothing new gets installed; if the preset can't compile TS 6
   I will come back with the options rather than quietly adding a dependency
   (CLAUDE.md).
2. **Step 7 — three constraints on the seed numbers at once.** Total headcount just under
   capacity (§5.1, #23), zero gaps from the `DEMO_SUBMISSIONS` patches, *and* declining
   `sun-am` yielding exactly one gap with reason `all-at-contract-limit` (§10). The third
   is the tight one: after confirmation every other employee must be either `unavailable`
   for `sun-am` or at their contract limit. If no assignment of `contractShifts` satisfies
   all three, the fix is to amend §14's Act 2 script — not to loosen the test — and I will
   bring the numbers before changing either.
3. **Step 4 — `orderSlotsByScarcity` (§4.3) takes no `assignments`.** So the ordering
   ignores capacity already consumed by pinned rows. Deterministic and harmless for a
   one-week seed; recording it now as a known approximation rather than discovering it at
   step 7. Only becomes a spec amendment if risk 2 traces back to it.
4. **Step 11 — Expo 57 / RN 0.86 / React 19.2 API drift.** Handled by reading the
   versioned docs at the step, not from memory (AGENTS.md).
5. **Steps 13–14 cannot be verified here** — no key (#25). They will be reported as
   not-done, never as assumed-working.

## Not in this plan

§12's out-of-scope list, and anything that would add a dependency (#33–35). No code is
written until this plan is agreed.
