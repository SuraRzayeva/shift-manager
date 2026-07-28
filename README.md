# Shift Availability Prototype

A working prototype exploring one question: **can we cut the time it takes to
publish a shift roster by fixing where availability is collected, rather than
making the roster editor faster?**

Built in one evening with Expo + TypeScript, using Claude Code.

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

## The bet

Capture availability in the employee's own words — free text or dictation —
rather than a structured form. The competitor here is WhatsApp: free, already
installed, zero training. A form that's more work than a chat message will
not get used.

**Riskiest assumption:** employees will submit at all.
**Falsified if:** fewer than 40% of invited employees submit in week one —
the point below which the manager still has to chase everyone, so nothing
is actually saved.

## The core design decision: where AI earns its place

| Job                                      | Approach                | Why                                                                                 |
| ---------------------------------------- | ----------------------- | ----------------------------------------------------------------------------------- |
| Messy sentence → structured availability | LLM                     | Genuinely fuzzy. Nothing else handles "not Thursday, but any weekend".              |
| Availability → shift assignments         | Deterministic algorithm | Constraint satisfaction is a solved problem. Deterministic, instant, unit-testable. |

Using a language model for allocation would be slower, non-deterministic and
untestable. Drawing that line was the main design work.

## Architecture

```
src/domain/   pure functions — no I/O, no React, no async
src/data/     the only place device storage is touched
src/ai/       the only place the network is touched
src/screens/  thin — they call domain + data, they hold no logic
```

`src/domain/` is pure by rule, which is what makes the business logic fully
testable without a simulator. Everything hard to test is pushed into a thin
shell around it.

## Running it

```bash
npm install
npm run verify     # tsc --noEmit && jest
npx expo start     # scan the QR code with Expo Go
```

## Demo flow

<!-- FILL IN AFTER BUILD -->

## Scope

**In:** availability capture, review and edit, allocation, confirmation.

**Out, deliberately:**

- Demand forecasting (holidays, local events) — a genuinely different problem
  needing sales history and event data. Named, not solved.
- Real auth — four users behind a role switcher. Fake the auth, make the loop real.
- Backend, sync, notifications, multi-site.

## Known shortcuts

- **The API key ships in the client.** Expo inlines `EXPO_PUBLIC_*` variables
  into the bundle, so this is not secret — it's a demo shortcut. In production
  the parse call goes through our own backend and the key never leaves it.
- Availability is stored on-device only. No multi-device story.
- The allocator optimises for simple coverage; it does not model
  qualifications, rest periods or cost.

## What I'd do next

<!-- FILL IN AFTER BUILD -->
