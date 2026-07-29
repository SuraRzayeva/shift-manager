# PLAN: implementation order and status

Build order and checkpoints for [SPEC.md](./SPEC.md). Section numbers refer to SPEC.md and
are not restated here. Where this plan and the spec disagree, the spec wins; if the spec is
wrong, it gets fixed there first (CLAUDE.md).

**Status: 11 of 12 steps done, plus an unplanned design pass (11a).** `npm run verify`
green, 144 tests, no dependencies added, the app runs. Three things outstanding, listed at
the bottom: one needs a human, one needs a go-ahead, one needs an API key.

## Starting state (for reference)

`src/ui/tokens.ts` existed; `src/{domain,data,ai,screens}/` and `__tests__/` were empty;
`App.tsx` was the Expo template; `jest` + `ts-jest` were in `devDependencies`; none of §11
existed, so nothing could be verified until step 1 landed.

## Ordering principle

Bottom-up through the layers in §3, because the test that decides the seed numbers
(`seed.test.ts`, §10) is an integration test over §4.3 and §4.5 and cannot be written
before they exist. Three consequences fixed the order:

- **Domain complete before `src/data/`** — §5.1's headcounts are an output of §10's demo
  invariant, not an input to it.
- **`seed.ts` before `src/ai/`** — the fakes read `DEMO_SUBMISSIONS` from §5.1.
- **`src/ui/` off the critical path** — §3 forbids it importing domain, so it had no
  dependency on steps 2–9.

One commit per step. `npm run verify` green at the end of every step, not just at
checkpoints.

---

## Steps

### 1. Toolchain + the first domain file — §11, §2, §4.1 — **done**

§11's items, `types.ts`, `week.ts`, `week.test.ts`. Bundled because `jest` exits non-zero
with no tests found, so the config and the first test had to land together.

> **Checkpoint A — first green `npm run verify`.** ✅

### 2. ~~`parseWire.ts` — §4.2~~ — **withdrawn (#38)**

Built and fully tested, then removed with the parser. Nothing depends on it.

### 3. `availability.ts` — §4.4 — **done**

### 4. `allocate.ts` — §4.3 — **done**

The largest step: `allocate`, `computeGaps`, `orderSlotsByScarcity`, `compareCandidates`.
`compareCandidates` and `orderSlotsByScarcity` were built and tested first, so `allocate`
is a loop over two tested primitives.

> **Checkpoint B — the allocator.** ✅ Determinism, all four `GapReason`s reachable,
> manager never assigned, pinned rows never moved.

### 5. `roster.ts` — §4.5 — **done**

The three behaviours that exist to keep screens dumb are tested here rather than trusted:
`pinnedFor` (#11), `assignmentsVisibleTo` (#31), and `explanation` clearing (#29).

### 6. `amend.ts` — §4.6 — **done**

> **Checkpoint C — domain complete.** ✅ Every function in §4 has a test.

### 7. `seed.ts` + the demo invariant — §5.1, §10 — **done**

`seed.test.ts` was written first, then the §5.1 numbers tuned until it passed.

> **Checkpoint D — the demo invariant.** ✅ Resolved numbers and the three properties Act 2
> depends on are recorded in §5.1.

### 8. `storage.ts` — §5.2 — **done**

No test: not domain, and §12 puts retry and conflict handling out of scope, which is most
of what there would be to test.

### 9. AI seam and fake — §6.1, §10 — **done, then reduced**

Originally the parser and explainer pair. #38 removed the parser half; what remains is
`explain.ts`, `fakeExplainer.ts`, `modelConfig.ts` and `index.ts`.

> **Checkpoint E — offline and keyless.** ✅ Proven by running the whole suite with a key
> set: still green, still on the fake, still no network.

### 10. `src/ui/` — §8 — **done, then redesigned**

Five components, then a second pass for a brighter, more spacious treatment: tint-plus-ink
state pairs instead of saturated fills (which also fixed a real 3.4:1 contrast failure on
amber), an iOS type scale, soft elevation, plus `Screen` and `PersonCard`. `WeekGrid`
became day-rows rather than fourteen flat cells.

An **architecture test** enforces what `tsc` cannot see: no domain/data/ai import inside
`src/ui/`, no hex outside `tokens.ts`, no clock/storage/network in `src/domain/`. It was
checked by injecting a violation and confirming it failed.

### 11. Screens and `App.tsx` — §9, §9.1 — **done**

> **Checkpoint F — the app runs.** ✅ 726 modules, clean bundle. Every screen screenshotted
> against real seeded state. One expected warning: RN 0.86 deprecates its own
> `SafeAreaView`, and the replacement package would break §12's no-dependencies rule.

`CaptureScreen` was removed with #38; `ReviewScreen` became `AvailabilityScreen`, the tap
grid, which is now the only capture surface.

### 11a. Design iteration — after Checkpoint F — **done**

Not in the original plan. It followed from looking at the built screens, which is the
only way most of these could have been found:

- Token layer rebuilt: brighter canvas, iOS type scale, soft elevation, and states as a
  tint-plus-ink pair instead of saturated fills — which also fixed a real 3.4:1 contrast
  failure on amber.
- Palette softened to pastel, and `unavailable` separated from `short` (#28 revised).
- Capture path reduced to the tap grid alone (#38), `CaptureScreen` unwired.
- `WeekGrid` restructured into day-rows, which is what makes the whole week fit one screen.
- `EmployeeHome` merged its two lists into one grid; confirm happens in the calendar.
- Icons: Unicode glyphs in fixed centred boxes with per-glyph optical scaling; chevrons
  drawn from borders rather than scaled from a font; a sun/moon pair tried and removed.
- Motion: enter transition, spring press, change pulse, skeleton breathe — all `Animated`,
  all native-driver.
- Launch screen fits all four cards without scrolling.

Three lessons worth keeping:

1. **A new file needs a Metro restart.** `tsc` stays green while the app fails with
   `Requiring unknown module`. Cost us three false alarms.
2. **Glyph metrics are not comparable across Unicode blocks.** Anything geometric should be
   drawn, not scaled out of a typeface.
3. **A convincing skeleton is a trap.** The first one mirrored the real grid and people
   tapped it instead of the button.

### 12. Walk the demo — §14 — **outstanding, needs a human**

Acts 1 and 2 end to end, then Reset, then the determinism check, then the offline check.

Every screen has been verified to *render* correctly against seeded state, but nobody has
tapped through the real flows — `simctl` cannot inject touches. This is the one gap between
"tests pass" and "it works".

### 13. ~~Eval — §7~~ — **withdrawn (#38)**

### 14. ~~Live provider pair — §6.3, §7.5~~ — **withdrawn in part (#38)**

The live *parser* is gone. A live explainer remains a one-file change whenever a model is
picked (§13) — no eval gates it any more.

---

## Risks, and how they turned out

1. **`ts-jest` 29 / `jest` 30 / TypeScript 6** — was real, but not a dependency problem.
   TS 6 no longer auto-includes `node_modules/@types`, so `describe`/`expect` were
   undefined. Fixed with `"types": ["jest", "node"]` in `tsconfig.json`. Nothing installed.
2. **Seed tuning (step 7)** — the constraints were satisfiable. Recorded in §5.1, including
   the three properties that are load-bearing for Act 2, so a future retune cannot quietly
   break the demo.
3. **`orderSlotsByScarcity` ignores capacity consumed by pinned rows** — still true, still a
   deliberate approximation. Deterministic, and harmless for a one-week seed.
4. **Expo 57 / RN 0.86 / React 19.2 drift** — handled by reading the versioned docs at
   step 11. Only finding: `SafeAreaView` deprecated, no dependency-free replacement.
5. **A live model could not be verified** — still true, and now much smaller in scope: it
   affects one display-only sentence, not the capture path.

## Still open

- **Step 12** — someone walking the demo. Every screen is verified to render against real
  seeded state, but nobody has tapped through the flows; `simctl` cannot inject touches.
- **Delete the orphaned parser code** — 324 lines listed in SPEC §15. Blocked on a
  go-ahead, and blocking two smaller cleanups behind it.
- **Which model writes the explanation** (§13). Not gated on anything; the app ships on
  `fakeExplainer`.
- **Nothing is committed to git yet.**
