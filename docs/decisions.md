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

## Input: text and voice, one pipeline

Both inputs converge on the same parse step — voice is text with an extra
step in front. That's why adding voice is cheap, and why text remains the
fallback when speech fails.

Voice matters because the competitor is a WhatsApp voice note. But loud
environments degrade speech badly, so text is never removed: the realistic
user is a manager in the back office or an employee on the sofa, not
someone at the pass during service.

## Riskiest assumption

Employees will submit availability in an app when WhatsApp is free, already
installed, and requires no training.

- Falsified if: fewer than 40% of invited employees submit in week one.
- De-risk: accept free text and dictation. Never a structured form. If it's
  more effort than a chat message, it won't get used.

## Where AI earns its place

- Messy sentence to structured availability: LLM. Genuinely fuzzy — nothing
  else handles "not Thursday, but any weekend".
- Availability to shift assignments: deterministic algorithm. Constraint
  satisfaction is solved. Deterministic, instant, unit-testable.

Using a model for allocation would be slower, non-deterministic and
untestable. Drawing this line was the main design work.

The manager still gets an AI moment, on the right side of the line: after the
algorithm decides, a model reads the finished roster and writes one plain
sentence about it — "Sam and Alex cover the weekend. Friday evening is one
short: only Jo was free and they are at their contract limit." It narrates a
decision it did not make. That demonstrates the line rather than asserting it.

## Which model: deliberately undecided

Not chosen yet, and not guessed. Parsing is the one place this product claims
AI is load-bearing, so it is the one place worth measuring.

Candidates will be scored against hand-labelled sentences, with the error
types kept apart rather than averaged: inventing availability puts a person on
a shift they never agreed to, while inventing unavailability only costs a gap.
A single accuracy number would hide the dangerous one. The other thing scored
separately is whether a model reliably distinguishes "did not mention Monday"
from "cannot work Monday" — the failure that silently wipes a week when
somebody amends their answer.

Nothing is blocked by the delay: every network call sits behind one interface
with a canned stand-in, so the loop, the tests and the demo all run without a
model. The eval design is in SPEC.md §7; results and the choice land here.

## In scope

Availability capture, review and edit, allocation, confirmation.

## Out of scope, and why

- Demand forecasting (holidays, local events): a genuinely different problem
  needing sales history and event data. Named, not solved.
- Real auth: four users behind a role switcher. Fake the auth, make the loop real.
- Backend, sync, notifications, multi-site.

## How we'd know it worked

- Leading: % of employees submitting availability each cycle.
- Lagging: manager time-to-publish, and post-publish edit count.
