# Decision: capture availability on the employee surface

## The problem

Shift managers at single sites (10–50 staff) rebuild the roster every week.
They collect availability through WhatsApp, verbal handoffs and paper, then
reconcile it by hand. It's slow and error-prone because the information is
fragmented, arrives late, and keeps changing — so plans get published late
and wrong, causing over- and understaffing that hits revenue directly.

## The bet

The manager bears the cost, but the fix belongs on the employee's surface.
The information is broken at the point of creation, not at the point of pain.
Speeding up the roster editor treats the symptom.

## Input: reversed — tap, not text or voice

**What we built first, and why.** Text and voice on one pipeline, converging on
an LLM parse step. The reasoning was competitive and it was sound: the thing we
are actually up against is a WhatsApp message or voice note. WhatsApp is free,
already installed, needs no training, and costs an employee about four seconds.
Anything that felt heavier than that would lose. Matching its affordance — say
it however you like, in words, out loud if you prefer — looked like table
stakes. So we accepted real complexity for it: a dense wire format, a
hand-written validator, a parse-failure fallback, an injected AI seam, and an
eval to pick a model.

**What building it revealed.** Once the availability grid existed on a real
screen, the comparison inverted. Fourteen sessions fit one phone screen as seven
day rows. Setting a typical week is about four taps — tap a day to set both its
sessions — with no keyboard, no network round trip, and nothing to read back and
check afterwards.

Against that, the text path is *more* work, not less: open a keyboard, compose a
sentence, wait for a parse, then review a grid anyway to confirm the machine
understood you. The review step was never optional — it existed precisely
because a wrong parse has to be the employee's to catch. So text always cost a
grid visit *plus* the typing.

**So the tap grid replaces both.** No LLM parsing, no voice input.

**The competitive point is stronger this way, not weaker.** We were trying to
tie with WhatsApp on WhatsApp's own terms. Tapping beats a WhatsApp message
outright:

- **Fewer actions.** Four taps against composing a sentence.
- **Nothing to get wrong.** A tap cannot invent availability. The worst failure
  the parser could produce — marking someone free who never said so, and putting
  them on a shift they never agreed to — is not mitigated here, it is
  structurally impossible. That was the failure the whole eval existed to
  measure.
- **Works with no signal.** The capture path touches no network at all. A break
  room with bad wifi was the exact scenario the parse-failure fallback was
  built to survive.
- **Structured at the point of creation.** WhatsApp's output still has to be
  reconciled by a human. This is already a data structure.

**What it costs us, honestly.** Amendments are the real loss. *"Actually
Saturday's off now"* is genuinely faster spoken than found on a grid, and after
the first submission that is the shape of most traffic. We are accepting a
slightly worse amendment path for a much better first-submission path, on the
grounds that the riskiest assumption is whether people submit *at all*.

**Where this leaves the AI argument.** Weakened but not void, and the line drawn
below is unchanged — if anything it moves in the same direction. The honest
version is now: on this problem, the deterministic path won twice. Allocation
was never a model's job, and it turns out capture wasn't either. What survives
is the manager's explanation sentence, which is the one place a model does
something no algorithm should.

Removed from SPEC.md as decision #38.

## Riskiest assumption

Employees will submit availability in an app when WhatsApp is free, already
installed, and requires no training.

- Falsified if: fewer than 40% of invited employees submit in week one.
- De-risk: make submitting cheaper than a chat message, by any route.

**Revised after building it.** The original de-risk read "accept free text and
dictation. Never a structured form." That instinct was aimed at long forms with
a dropdown per day — which a one-screen tap grid is not. See the input section
above: the grid turned out to be the cheaper route, so it is the only route.

## Where AI earns its place

- ~~Messy sentence to structured availability: LLM.~~ **Withdrawn.** Genuinely
  fuzzy, and a model handles it well — but the fuzziness was self-inflicted. Ask
  for the answer in a form that cannot be ambiguous and there is nothing to
  parse. See the input section above.
- Availability to shift assignments: deterministic algorithm. Constraint
  satisfaction is solved. Deterministic, instant, unit-testable.

Using a model for allocation would be slower, non-deterministic and
untestable. Drawing this line was the main design work — and the more useful
lesson is that the line moved further than expected once we built both sides
of it. Twice we found a deterministic path was not just adequate but better.

The manager still gets an AI moment, on the right side of the line: after the
algorithm decides, a model reads the finished roster and writes one plain
sentence about it — "Sam and Alex cover the weekend. Friday evening is one
short: only Jo was free and they are at their contract limit." It narrates a
decision it did not make. That demonstrates the line rather than asserting it.

## Which model: and why there is no longer an eval

The plan was to score candidates against hand-labelled sentences, keeping the
error types apart rather than averaging them: inventing availability puts a
person on a shift they never agreed to, while inventing unavailability only
costs a gap. A single accuracy number would have hidden the dangerous one.

**That eval is gone, and its own logic is why.** It was built to measure one
risk — a model writing down availability nobody gave it. Removing the parser
removes the risk rather than measuring it. Spending on an eval to confirm a
model is safe enough is the worse answer when you can delete the exposure.

What remains is the explanation sentence, and it does not need an eval. The
roster is already decided before the model sees it; the model cannot change an
assignment; a bad sentence is embarrassing, not harmful; and a wrong one falls
back to a template. So this is now a straight pick whenever a key exists, not a
measurement problem.

Nothing is blocked: the one remaining call sits behind an interface with a canned
stand-in, so the loop, the tests and the whole demo run with no model and no key.

## In scope

Availability capture by tapping, edit, allocation, confirmation.

## Out of scope, and why

- Demand forecasting (holidays, local events): a genuinely different problem
  needing sales history and event data. Named, not solved.
- Real auth: four users behind a role switcher. Fake the auth, make the loop real.
- Backend, sync, notifications, multi-site.
- LLM parsing of availability, and voice input: built, measured against the grid,
  removed. See the input section above.

## Two more things the screen changed

Both were designed one way, built, and corrected against a real device. Recorded
because they are product decisions, not styling.

**A resting state is not a rejection.** "Cannot work Saturday" originally shared a
colour with "this shift is understaffed", on the reasoning that a person's answer
and a shift's deficit never need comparing. Opening the picker on an untouched week
disproved it: fourteen alarm-coloured cells reading "Can't" — fourteen rejections
the employee had not made. The resting state is now neutral, and understaffed is
the only warning colour left. The employee's first impression of the product is a
blank form, not a wall of refusals.

**One week, not two lists.** Shifts and availability started as separate sections,
which made the same Tuesday appear twice and put "accept this shift" nowhere near
the week it belonged to. They are now one grid: the employee's availability
recedes, the shifts they were given come forward, and accepting is a tap on the day
itself. Declining stays outside the grid on purpose — it is destructive and carries
a note, so it must never be the same tap that accepts.

## How we'd know it worked

- Leading: % of employees submitting availability each cycle.
- Lagging: manager time-to-publish, and post-publish edit count.
