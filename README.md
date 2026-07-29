# Shift Availability Prototype

A working prototype exploring one question: **can we cut the time it takes to
publish a shift roster by fixing where availability is collected, rather than
making the roster editor faster?**

Built with Expo + TypeScript, using Claude Code.

Design reasoning is in [docs/decisions.md](docs/decisions.md); the implementation
spec, including every decision and the ones that were withdrawn, is in
[docs/SPEC.md](docs/SPEC.md).

---

## The problem

Shift managers at single sites (10–50 staff) rebuild the roster every week.
They collect availability through WhatsApp, verbal handoffs and paper, then
reconcile it by hand. The reconciliation is slow and error-prone because the
information is fragmented, arrives late, and keeps changing — so plans get
published late and wrong, causing over- and understaffing that hits revenue
directly.

The manager bears the cost, but the fix belongs on the employee's surface:
the information is broken at the point of creation, not at the point of pain.

## The bet, and the reversal

**Riskiest assumption:** employees will submit at all.
**Falsified if:** fewer than 40% of invited employees submit in week one —
the point below which the manager still has to chase everyone, so nothing
is actually saved.

The original bet was to capture availability in the employee's **own words** —
free text and dictation, parsed by an LLM. The reasoning was competitive and it
was sound: the thing we are up against is a WhatsApp message, which is free,
already installed and needs no training. Matching that affordance looked like
table stakes, so we accepted real complexity for it — a dense wire format, a
hand-written validator, a parse-failure fallback and an eval to choose a model.

**It was built, and then removed.** Once the availability grid existed on a real
screen the comparison inverted: fourteen sessions fit one phone screen as seven
day-rows, and setting a typical week is about four taps — no keyboard, no network
round trip, and nothing to read back and check. The text path turned out to be
*more* work, because the review step was never optional. A wrong parse has to be
the employee's to catch, so text always cost a grid visit **plus** the typing.

So the tap grid is the only capture path. This beats WhatsApp rather than tying
with it:

- **Fewer actions** — four taps against composing a sentence.
- **Nothing to get wrong** — a tap cannot invent availability. The worst failure
  the parser could produce, putting someone on a shift they never agreed to, is
  not mitigated here; it is structurally impossible.
- **Works with no signal** — the capture path touches no network at all.
- **Structured at the point of creation** — WhatsApp's output still has to be
  reconciled by a human. This is already a data structure.

The honest cost is amendments: *"actually Saturday's off now"* really is faster
spoken than found on a grid. We accept a slightly worse amendment path for a much
better first-submission path, because whether people submit *at all* is the risk
that matters.

Full reasoning, including what the reversal does to the AI argument, is in
[docs/decisions.md](docs/decisions.md).

## Where AI earns its place

| Job | Approach | Why |
| --- | --- | --- |
| Availability → shift assignments | Deterministic algorithm | Constraint satisfaction is a solved problem. Deterministic, instant, unit-testable |
| Finished roster → one plain sentence for the manager | LLM | Narrating a decision it did not make. The one job here no algorithm should have |
| ~~Messy sentence → structured availability~~ | ~~LLM~~ | **Withdrawn.** Genuinely fuzzy, and a model handles it well — but the fuzziness was self-inflicted. Ask for the answer in a form that cannot be ambiguous and there is nothing to parse |

Using a language model for allocation would be slower, non-deterministic and
untestable. Drawing that line was the main design work — and the more useful
lesson is that the line moved further than expected once both sides were built.
Twice, the deterministic path turned out to be not merely adequate but better.

What survives is the manager's explanation sentence: after the algorithm decides,
a model reads the finished roster and writes one line about it — *"Alex takes 5
shifts, Sam 3 and Jo 2. Sun morning is 1 short: only Jo was free and they are at
their contract limit."* It narrates; it cannot change an assignment.

## Architecture

```
src/domain/   pure functions — no I/O, no React, no async, no clock
src/data/     the only place device storage is touched
src/ai/       the only place the network is touched (the explainer alone)
src/ui/       design tokens and presentational components — imports no domain
src/screens/  thin — they call domain + data + ui, they hold no logic
```

`src/domain/` is pure by rule, which is what makes the business logic fully
testable without a simulator. Everything hard to test is pushed into a thin
shell around it.

Three of these rules are enforced by a test rather than by good intentions, because
all three compile perfectly when broken: no domain import inside `src/ui/`, no hex
literal outside `tokens.ts`, and no clock, storage or network in `src/domain/`.

**No dependencies were added.** The prototype runs on the five packages Expo
installs. That constraint shaped real decisions — plain `fetch` over a provider
SDK, Unicode-and-drawn icons over an icon font, `Animated` over a gesture library
— and it is what keeps `git clone && npm install && npx expo start` working.

## Running it

```bash
npm install
npm run verify     # tsc --noEmit && jest
npx expo start     # then press i, or scan the QR code with Expo Go
```

**No API key is needed.** `npm run verify` touches no network, and the whole demo
runs on a canned explainer. Set `EXPO_PUBLIC_MODEL_API_KEY` only if you want the
real explanation sentence — and even then, nothing in the loop depends on it.

## Demo flow

Four entry points on the launch screen: a manager and three employees with
different contract hours.

**Act 1 — collect and publish.**
Open each employee, tap their availability onto the week grid, save. Tapping a day
name sets both its sessions, so a typical week is a few taps. Then open the
manager: `3 of 3 submitted`, **Fill the week** → every shift covered, zero gaps,
and a written explanation of the result. **Publish**.

Each employee now sees their shifts inside their own week grid — their
availability receded into the background, the shifts they were given brought
forward — and accepts by tapping the day itself.

**Act 2 — someone drops out.**
An employee declines Sunday morning with a note. The slot reopens and **refills
itself immediately** — the manager is not a bottleneck on a decline. In the seeded
week nobody else *can* cover it, so it surfaces as a single gap card naming the
reason (`everyone free is at their contract limit`), who is worth calling, and the
note they left. The explanation sentence is rewritten; the stale one never shows.
Re-run changes nothing, which is the point — publishing freezes the board, so a
re-run can only fill gaps.

**Reset** on the launch screen returns to a clean state, so it can be run again.

## Design

All colour, spacing and type come from `src/ui/tokens.ts`. State is never
communicated by colour alone — every chip carries a word and usually a glyph.

Two decisions worth calling out, both of which were made wrong first and corrected
against a real screen:

- **The resting state is neutral.** "I can't work Saturday" is an ordinary answer,
  not an error. It originally shared a colour with *understaffed shift*, which
  meant an untouched week opened as fourteen alarm-red cells reading "Can't" —
  fourteen rejections the employee had not made. Understaffed is now the only
  coloured warning in the palette.
- **One grid, not two lists.** Shifts and availability were separate at first,
  which made the same Tuesday appear twice and put "accept this shift" nowhere
  near the week it belonged to.

## Scope

**In:** availability capture, edit, allocation, confirmation.

**Out, deliberately:**

- Demand forecasting (holidays, local events) — a genuinely different problem
  needing sales history and event data. Named, not solved.
- Real auth — four users behind a role switcher. Fake the auth, make the loop real.
- Backend, sync, notifications, multi-site.
- LLM parsing and voice input — built, measured against the grid, removed. See
  above.

## Known shortcuts

- Availability is stored on-device only, in a single versioned blob. No
  multi-device story; a version mismatch reseeds rather than migrating.
- The allocator optimises for simple coverage. It does not model qualifications,
  rest periods or cost. Contract shifts are the only hard capacity constraint.
- One fixed week and a display-only deadline label, so no domain function reads a
  clock and every test is pure input → output.
- If a model key is set, it ships in the client — Expo inlines `EXPO_PUBLIC_*` into
  the bundle. In production the explain call would go through our own backend. It
  is optional and display-only, so the exposure is much smaller than it was when a
  parser depended on it.
- React Native 0.86 deprecates its own `SafeAreaView`, and the replacement is a
  new dependency. The built-in still works; the cost is one startup warning.

## What I'd do next

1. **Put the tap grid in front of real employees.** The whole reversal above rests
   on a judgement about effort made from a screenshot, not from data. The metric
   already exists: percentage submitting in week one.
2. **Solve amendments properly.** This is the one place the removed text path was
   genuinely better, and it is the traffic that recurs every week after the first
   submission. Worth its own design pass rather than reinstating a parser by
   default.
3. **Notifications**, which the loop currently fakes. A decline silently refills
   the slot and gives someone else a shift; today they find out by opening the app.
4. **Manager-editable demand.** The shift template is seed data. Real sites change
   their demand week to week.
5. **A rest-period constraint.** The cheapest real-world constraint to add, and the
   first one a manager would ask for after coverage.
