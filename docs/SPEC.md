# SPEC: availability → allocation → confirmation

Implementation spec for the loop described in [decisions.md](./decisions.md). Every
decision below was made deliberately; the rationale column exists so a reviewer can tell
a choice from an accident.

Read <https://docs.expo.dev/versions/v57.0.0/> before writing code (see AGENTS.md).

---

## 1. Decisions

| # | Decision | Why |
| --- | --- | --- |
| 1 | Availability is a **day × named-slot grid** (14 slots), not time intervals | A closed set means allocation is a dictionary lookup instead of interval arithmetic, and the whole week fits one screen as tappable chips |
| 2 | **Tri-state** per slot: `unavailable` / `available` / `preferred` | Expresses "any weekend, not Thursday" on one axis. `preferred` only breaks ties — it never overrides coverage |
| 3 | Nothing is stored until an explicit **Save** | The grid is a live draft. The employee sees exactly what will be saved before it is, and can back out |
| 4 | ~~Second submission **merges** — only mentioned slots change~~ | **Withdrawn with #38.** Merge semantics existed because a sentence spoke to only part of the week. A tap edits one session directly, so there is nothing to merge |
| 5 | ~~Wire format is **dense**: all 14 keys, 4th value `unmentioned`~~ | **Withdrawn with #38.** No model output to validate |
| 6 | ~~Wire validation is a **hand-written pure function**~~ | **Withdrawn with #38.** Nothing to validate |
| 7 | ~~Parse failure **falls through to the manual grid**~~ | **Withdrawn with #38.** The grid is now the only path, so there is no failure mode to fall back from — which is the point |
| 8 | `src/ai/` sits behind an **injected interface + canned fake** | Now the explainer only (#22). `npm run verify` needs no network and no key; a reviewer can clone this and demo it keyless |
| 9 | Allocator is **greedy, scarcest slot first** | Linear, trivially testable, and every assignment has a one-line reason. Not provably optimal — accepted |
| 10 | Uncoverable slots return **typed gaps** with a reason and near-misses | The manager sees *why* Sunday is short, which is the reconciliation work we set out to remove |
| 11 | **Publishing freezes the board.** Before publish a draft re-runs freely; after publish *every* existing assignment is pinned — pending as well as confirmed | Nothing an employee has been told is ever silently moved. A re-run after publish can only fill gaps. See §4.3 |
| 12 | Tie-break: `preferred` → lowest `assigned / contractShifts` → `employeeId` | A total order, so re-runs are byte-identical |
| 13 | Per-employee **contract shifts** as a hard cap | Without it one eager employee takes all 14 slots, the fairness tiebreak is decorative, and gap reasons are unreachable |
| 14 | Demand is a **seeded template with per-slot headcount** | Headcount > 1 makes "1 of 2 filled" — the actual understaffing state — representable |
| 15 | `draft → published`; a decline **auto-reopens the slot and immediately refills it** | The manager isn't a bottleneck on any decline. If nobody else can cover, *then* it shows up as a gap |
| 16 | Decline carries an **optional note**, displayed never parsed | The note is what tells the manager whether to chase or re-allocate |
| 17 | Declines are recorded **on the roster** as a hard exclusion | Stops the allocator re-offering a refused slot without rewriting what the employee submitted |
| 18 | Explicit **screen enum per role**, launch screen as root | Matches the demo: four entry points, log in, act, return to launch |
| 19 | `publishedAt` **stored**; "fully confirmed" **derived** | Publishing isn't implied by any data; full confirmation is. A decline reverts the state with zero extra logic |
| 20 | Single **versioned blob** in AsyncStorage | Atomic, no partial-write skew, and a version mismatch reseeds instead of crashing on a reviewer's device |
| 21 | **Fixed week constant** + display-only deadline label | No `Date` in `src/domain/`, so every test is pure input→output with no fake timers |
| 22 | The allocator decides; **AI explains** the result | Keeps the doc's central claim intact and *demonstrates* the line rather than asserting it |
| 23 | Seed week is **coverable**; the gap appears from a live decline | Both the full-green and the short states render, and neither is faked by rigged seed data |
| 24 | Late amendment: **confirmed locks, pending auto-declines** | Availability keeps changing (the premise), but a confirmed commitment isn't silently revoked |
| 25 | **Model and provider deliberately undecided** for the explainer | No key available, and prose quality is no longer a load-bearing claim, so there is nothing worth an eval. The app ships on `fakeExplainer` |
| 26 | ~~Eval scores **invented availability separately** from invented unavailability~~ | **Withdrawn with #38.** Both failure modes belonged to the parser. A tap cannot invent an answer the employee did not give — which is the strongest thing to be said for it |
| 27 | `preferred` is a **deeper shade of the available green** | It's a stronger form of "yes", not a third category. A third hue would compete with `confirmed` blue |
| 28 | `short` is the **only coloured-warning state**; `unavailable` is neutral | Revised while building it: sharing a colour said "you can't work Saturday" and "this shift is understaffed" were the same kind of fact. They are not. One is an ordinary answer and the resting value of every chip; the other is a problem. See §8.1 |
| 29 | `explanation` is **cleared whenever coverage changes** | Otherwise the AI's sentence describes a roster that no longer exists — a stale line on stage during Act 2 |
| 30 | `publish` is **idempotent**; there is no second publish | Once the roster is out, later fills are visible immediately. A "republish" step would carry no meaning |
| 31 | Employees see **no assignments before publish** | The manager's draft is private. Enforced in domain, not left to a screen |
| 32 | ~~Eval covers a **cheap and a strong model from each provider**~~ | **Withdrawn with #38.** The eval measured parse accuracy. No parser, nothing to measure |
| 33 | Network calls use **plain `fetch`**, no provider SDK | One POST for the explainer. React Native makes Node-first SDKs a real risk for no matching gain |
| 34 | ~~The eval runs on **jest with its own config**~~ | **Withdrawn with #38.** No eval |
| 35 | ~~Voice is the **platform keyboard's dictation button**~~ | **Withdrawn with #38.** No text input to dictate into |
| 36 | The **tap grid is the only** capture path | Fourteen sessions on one screen, ~4 taps, no keyboard, no network, nothing to check afterwards. See #38 |
| 37 | ~~Both paths land on the **same grid**~~ | **Withdrawn with #38.** There is one path |
| 38 | **No LLM parsing and no voice input.** Availability is picked, not described | The premise was that WhatsApp — free, installed, zero training — is the competitor, so matching its text-and-voice affordance was table stakes. Building both revealed the opposite: a one-screen tap grid is *fewer* actions than typing or dictating a sentence, and lower risk with it. It beats WhatsApp on the axis that actually matters rather than tying on WhatsApp's own terms. Full reasoning in decisions.md |

**Net effect: the prototype adds no dependencies at all.** For something a reviewer will
clone and run, that is worth protecting.

---

## 2. Data model — `src/domain/types.ts`

```ts
export type Weekday = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun'
export type SlotPart = 'am' | 'pm'
export type SlotId = `${Weekday}-${SlotPart}`          // 14 values

export type UserId = string
export type Role = 'manager' | 'employee'

export type User = {
  id: UserId
  name: string
  role: Role
  contractShifts: number        // hard weekly cap; 0 for the manager
}

/** Stored preference. Three states. */
export type SlotPref = 'unavailable' | 'available' | 'preferred'

/** A partial set of slots — used to seed the demo and to set a whole day at once. */
export type AvailabilityPatch = Partial<Record<SlotId, SlotPref>>

export type Availability = {
  employeeId: UserId
  weekId: string
  slots: Record<SlotId, SlotPref>   // always all 14 keys
  rawText: string[]                 // every sentence submitted, newest last
}

export type Shift = {
  slotId: SlotId
  requiredHeadcount: number
}

export type Assignment = {
  slotId: SlotId
  employeeId: UserId
  status: 'pending' | 'confirmed'
}

export type Decline = {
  slotId: SlotId
  employeeId: UserId
  note?: string
}

export type Roster = {
  weekId: string
  assignments: Assignment[]
  declines: Decline[]
  publishedAt: string | null        // ISO; supplied by the caller, never read from a clock in domain
  explanation: string | null        // model prose, display only; cleared on any coverage change
}

export type GapReason =
  | 'no-one-available'
  | 'all-declined'
  | 'all-at-contract-limit'
  | 'not-yet-allocated'      // fillable, but the allocator has not run since the opening appeared

export type Gap = {
  slotId: SlotId
  shortfall: number                 // required minus filled
  reason: GapReason
  nearMisses: UserId[]              // who to call — see §4.3
}

export type AllocationResult = {
  assignments: Assignment[]
  gaps: Gap[]
}

export type RosterState = 'draft' | 'awaiting' | 'short' | 'confirmed'
```

`publishedAt` is a string the screen supplies (`new Date().toISOString()`). Domain
functions never read a clock — that is what keeps decision #21 true.

---

## 3. Layers

```
src/domain/   pure. no I/O, no React, no async, no Date
src/data/     the only place AsyncStorage is touched
src/ai/       the only place the network is touched
src/ui/       design tokens and presentational components. no domain imports
src/screens/  thin. call domain + data + ui, hold no logic
```

`src/ui/` is presentation only. It may not import from `src/domain/`, `src/data/` or
`src/ai/` — a component receives a colour and a label, never a `Roster`. That keeps the
rule in CLAUDE.md ("screens are thin") from being dodged by pushing logic one layer
sideways.

`src/ai/` importing the demo script from `src/data/seed.ts` (§5.1) is fine. The layer
rule is about *AsyncStorage*, and `seed.ts` is pure data with no I/O in it.

---

## 4. `src/domain/`

### 4.1 `week.ts`

```ts
export const WEEK_ID: string                       // '2026-W31'
export const DEADLINE_LABEL: string                // 'Fri 18:00' — display only; screens
                                                   // prefix a clock glyph for 'closes'
export const WEEK_LABEL: string                    // 'Week 31' — display only, so no screen
                                                   // has to pick WEEK_ID apart
export const SLOT_IDS: readonly SlotId[]           // 14, fixed order mon-am … sun-pm
export function slotLabel(slotId: SlotId): string   // 'Mon morning'
export function slotDayLabel(slotId: SlotId): string     // 'Mon'
export function slotPartLabel(slotId: SlotId): string    // 'Morning'
export function slotsByDay(): { day: Weekday; label: string; slots: SlotId[] }[]  // drives the grid
export function emptySlots(): Record<SlotId, SlotPref>   // every slot 'unavailable'
```

`emptySlots()` defaults to `unavailable`: the absence of a statement is never read as
consent. `SLOT_IDS` order is the deterministic tiebreak for slot ordering in §4.3.

### 4.2 ~~`parseWire.ts`~~ — removed with #38

Validated a model's dense 14-key response into a sparse patch. With no model there is no
wire format, so the file, its types (`WireSlotPref`, `WirePatch`) and its twelve tests are
gone. Section number retained so every `§4.x` reference elsewhere still points where it
did.

### 4.3 `allocate.ts`

```ts
export type GapInput = {
  shifts: Shift[]
  users: User[]
  availabilities: Availability[]
  assignments: Assignment[]
  declines: Decline[]
}

export type AllocateInput = {
  shifts: Shift[]
  users: User[]                  // manager filtered out here, not by the caller
  availabilities: Availability[]
  pinned: Assignment[]           // immovable. see the pinning rule below
  declines: Decline[]            // hard (employee, slot) exclusions
}

export function allocate(input: AllocateInput): AllocationResult
export function computeGaps(input: GapInput): Gap[]

export function orderSlotsByScarcity(
  shifts: Shift[],
  users: User[],
  availabilities: Availability[],
  declines: Decline[],
): SlotId[]

export type Candidate = { employee: User; pref: SlotPref; assignedCount: number }
export function compareCandidates(a: Candidate, b: Candidate): number
```

**Who is pinned — decision #11.** The caller gets this set from `pinnedFor(roster)`
(§4.5), never by hand:

- Roster not published → `[]`. A draft is the manager's private workspace and re-runs
  from scratch.
- Roster published → **every current assignment**, pending and confirmed alike.

Pinning only the confirmed ones would be a real bug: an employee who has been shown a
shift but hasn't opened the app yet could have it silently reassigned by a re-run. Once
something has been communicated, it doesn't move. A decline removes the assignment
first, which is exactly what reopens that slot for the next run.

**Algorithm.** Start from `pinned`. Each shift contributes
`requiredHeadcount − pinnedCount` openings. Walk slots in `orderSlotsByScarcity` order
(fewest eligible candidates first, ties broken by `SLOT_IDS` index) and fill each
opening with the best candidate by `compareCandidates`, recomputing `assignedCount` as
you go.

**Eligibility** for a slot: `slots[slotId] !== 'unavailable'`, the `(employee, slot)`
pair is not in `declines`, and `assignedCount < contractShifts`. `orderSlotsByScarcity`
counts candidates by the same rule, which is why it takes `declines` — an ordering built
on a different definition of "eligible" than the fill step would pick the wrong slots to
prioritise.

**`compareCandidates`** — a total order, so there are no ties and no run-to-run drift:

1. `preferred` beats `available`
2. lower `assignedCount / contractShifts` wins
3. `employeeId` lexicographic

`allocate` filters `users` to `role === 'employee'` before anything else. The manager has
`contractShifts: 0`, so leaving them in would divide by zero in step 2 as well as putting
the manager on the rota.

**`computeGaps`** is a waterfall, which is what makes each `GapReason` reachable and
`nearMisses` mean something concrete ("who do I call"):

The pool starts from employees **not already working that slot** — they cannot fill a
second opening in it.

| Stage | Empties the pool → reason | `nearMisses` |
| --- | --- | --- |
| Employees not `unavailable` for the slot | `no-one-available` | everyone who marked it `unavailable` |
| …minus those who declined it | `all-declined` | everyone who declined it |
| …minus those at their contract limit | `all-at-contract-limit` | those at limit who were otherwise eligible |
| nothing emptied the pool | `not-yet-allocated` | those who could still take it |

`not-yet-allocated` covers a shortfall nothing else explains: the slot is short, but
somebody could still cover it. It has to exist because gaps are derived on every render
while `allocate` runs only on an event. Without it, either the gap would be suppressed —
leaving `rosterState` reading `confirmed` over an understaffed week — or one of the other
three reasons would have to lie about why. Its `nearMisses` are exactly the people the
next run would draw from, which makes the gap card actionable rather than merely honest.

Since #15 refills on every decline, the reachable path is now **new availability arriving
after publish**: a previously impossible slot becomes coverable, and the reason tells the
manager to press Re-run. A decline no longer produces this state — it either refills or
lands on one of the three exhausted-pool reasons.

Gaps are **always derived, never stored**. `allocate()` calls `computeGaps` internally,
and the manager screen calls it again on every render — so a decline can't leave a stale
gap snapshot behind.

With zero submissions, every shift comes back as a gap with reason `no-one-available`
and `nearMisses: []`. That is correct behaviour, not an edge case to guard against — and
it is why `nearMisses` counts only employees who **submitted** and said no. Someone who
never submitted has no answer to revisit, so they are not a near miss.

### 4.4 `availability.ts`

```ts
export function emptyAvailability(employeeId: UserId, weekId: string): Availability

export function mergeAvailability(
  prior: Availability,
  patch: AvailabilityPatch,
  rawText: string,
): Availability

export function applyManualEdit(
  availability: Availability,
  slotId: SlotId,
  pref: SlotPref,
): Availability

export function submissionStatus(
  users: User[],
  availabilities: Availability[],
): { submitted: number; total: number; missing: UserId[] }
```

`mergeAvailability` overwrites only the slots present in `patch` and leaves everything else
at its prior value. With #38 its only remaining caller is the seed (§5.1) — the app itself
edits one session at a time through `applyManualEdit`.

`Availability.rawText` is **vestigial** and slated for removal: it existed to keep every
sentence an employee submitted, and there are no sentences now. See §15.

`submissionStatus` counts employees only; the manager is never "missing".

### 4.5 `roster.ts`

```ts
export function emptyRoster(weekId: string): Roster

export function pinnedFor(roster: Roster): Assignment[]
export function applyAllocation(roster: Roster, result: AllocationResult): Roster
export function publish(roster: Roster, at: string): Roster
export function setExplanation(roster: Roster, explanation: string): Roster

export function confirmAssignment(roster: Roster, slotId: SlotId, employeeId: UserId): Roster
export function declineAssignment(
  roster: Roster,
  slotId: SlotId,
  employeeId: UserId,
  ctx: AllocationContext,        // removes, records, then refills — see below
  note?: string,
): Roster

export function assignmentsVisibleTo(roster: Roster, employeeId: UserId): Assignment[]

export function rosterState(
  roster: Roster,
  shifts: Shift[],
  users: User[],
  availabilities: Availability[],
): RosterState
```

**`pinnedFor`** implements decision #11: `[]` before publish, every current assignment
after. It lives here so no screen can get the rule wrong.

**`applyAllocation`** replaces `assignments` wholesale with `result.assignments`. That is
safe precisely because `allocate` was seeded with the pinned set and returns it back
unchanged alongside the new rows — so a wholesale replace preserves every pinned
assignment, including its `confirmed` status.

**`declineAssignment` works on `pending` and `confirmed` alike.** It does three things in
one function, so no caller can forget one of them (#17):

1. Removes the assignment, reopening the slot.
2. Appends a `Decline`, so the allocator never re-offers it to the same person.
3. **Refills immediately**, by running `allocate` against `pinnedFor(roster)`.

Step 3 is what makes #15's rationale true. Without it the manager *is* the bottleneck on
every decline: the slot sits empty until somebody presses Re-run. Because the refill is
seeded with the pinned set, it can only ever **add** — no existing row, pending or
confirmed, can move (#11). If nobody else can cover the slot it stays short and surfaces
as a gap with a reason, which is the Act 2 case.

The refill is a re-run of the whole board, not just the reopened slot, so it also picks up
any other outstanding gap it can now reach. That is the same "can only fill gaps"
operation #11 already describes; scoping it to one slot would leave coverage on the table
for no benefit.

Declining something already confirmed is the normal case: it is exactly what Act 2 does.

`declineAssignment` and `amendAvailability` therefore both take an `AllocationContext`
(`shifts`, `users`, `availabilities`). `amendAvailability` substitutes the amended record
into that context before refilling — handed the stale copy, the refill would read the
employee's pre-amendment answer for every other slot it touches.

**`applyAllocation` and `declineAssignment` both set `explanation: null`** — decision
#29. Anything that changes who works when invalidates the sentence describing it.
`confirmAssignment` does *not* clear it, because confirming changes nobody's shift. The
manager screen requests a fresh explanation whenever it finds `explanation === null` on
a roster with assignments.

**`publish` is idempotent** — if `publishedAt` is already set it returns the roster
unchanged, keeping the original timestamp. Slots filled by a later re-run go out as
`pending` immediately; there is no second publish step.

**`assignmentsVisibleTo` returns `[]` when `publishedAt === null`**, otherwise that
employee's assignments. Decision #31 lives here rather than in a screen, so it is
testable and can't be forgotten in a second place.

`rosterState` precedence, checked in order:

1. `publishedAt === null` → `draft`
2. any gap → `short`
3. any `pending` assignment → `awaiting`
4. otherwise → `confirmed`

`short` outranks `awaiting` because an unfilled shift is the more urgent fact. A decline
moves `confirmed → short` with no transition code at all — decision #19 earning its
keep.

### 4.6 `amend.ts`

```ts
export function amendAvailability(
  availability: Availability,
  roster: Roster,
  slotId: SlotId,
  pref: SlotPref,
  ctx: AllocationContext,
): { availability: Availability; roster: Roster; refused: boolean }
```

- Confirmed assignment at that slot → `refused: true`, nothing changes. The UI shows the
  slot locked with "you've confirmed this — decline it to change."
- Pending assignment, and `pref` becomes `unavailable` → the assignment is declined with
  the automatic note `"availability changed"`, so the manager's gap list explains itself
  without anyone typing.
- Otherwise → a plain edit.

---

## 5. `src/data/`

### 5.1 `seed.ts` (pure — no AsyncStorage)

```ts
export const SHIFTS: Shift[]              // demand template; never mutated

export type DemoSubmission = {
  employeeId: UserId
  label: string                           // 'Weekends only' — describes the pattern, for the demo script
  patch: AvailabilityPatch                // the availability itself, hand-written
}
export const DEMO_SUBMISSIONS: DemoSubmission[]   // exactly three

export function seedState(): Persisted    // 4 users, empty availabilities, empty roster
```

Four users: one manager (`contractShifts: 0`, never a candidate) and three employees
with **different** contract shifts, so the roster shows a realistic full-time/student
mix rather than three interchangeable people.

**`DEMO_SUBMISSIONS` is the single definition of the demo script.** With #38 it has one
consumer — `seed.test.ts` (§10) applies the patches to assert the demo invariant — where it
previously also fed `fakeParser` and the eval cases. Keeping it as the single definition
still matters: the seed numbers and the demo script have to agree, and that agreement is
what `seed.test.ts` guards.

Total `requiredHeadcount` must sit just under total employee capacity — coverable with
slack, per decision #23. Exact numbers were tuned until `seed.test.ts` passed; that test
is the guard, not a hope. **Resolved:**

| | |
| --- | --- |
| Demand | 10 staffed sessions, 11 headcount (`fri-pm` needs 2) |
| Capacity | Alex 6, Jo 2, Sam 4 = 12 — one shift of slack |
| Act 1 result | Alex 5/6 weekday evenings · Sam 4/4 weekday mornings, `fri-pm`, `sun-am` · Jo 2/2 both Saturday sessions |

Three properties make Act 2 work, and all three are load-bearing:

- **The slack sits on Alex, who is unavailable at weekends.** Spare capacity anywhere else
  would let the refill (#15) cover `sun-am`, and Act 2 would have no gap.
- **`sun-am` goes to Sam because Sam marked it `preferred`.** That is what stops the
  lexicographic tiebreak handing it to Jo, whose being at 2/2 is the whole point.
- **Jo's cap equals Jo's staffed-slot count minus `sun-am`.** Jo fills both Saturday
  sessions and is then at limit, which is what makes the reason
  `all-at-contract-limit` rather than `all-declined` or `not-yet-allocated`.

Four slots (`mon-am`, `wed-am`, `fri-am`, `sun-pm`) carry no demand — a small site does not
staff every session. The manager's coverage grid therefore needs a **no-demand** rendering
alongside covered and short (§8.2).

### 5.2 `storage.ts` (the only AsyncStorage surface)

`Persisted` is **declared in `seed.ts`** and re-exported here, because `seedState()`
returns it while `storage.ts` imports `seedState` — declaring it here would make the two
files import each other. The public surface below is unchanged.

```ts
export type { Persisted } from './seed'
// export type Persisted = {
//   schemaVersion: 1
//   users: User[]
//   availabilities: Availability[]
//   roster: Roster
// }

export async function loadState(): Promise<Persisted>   // reseeds on miss/version/parse error
export async function saveState(state: Persisted): Promise<void>
export async function resetToSeed(): Promise<Persisted>
```

Key: `shift-prototype/v1`. `SHIFTS` is not persisted — it is a constant, not state.
`activeUser` is not persisted either, so a relaunch always lands on the launch screen,
which keeps that screen the reliable root of the demo.

A failed write is logged and otherwise ignored; in-memory state stays authoritative for
the session. Retry and conflict handling are out of scope (§12).

---

## 6. `src/ai/` (the only network surface)

With #38 this layer holds **only the explainer**. The parse seam, the live/fake parser pair
and the request envelope for them are gone.

**The model and provider remain deliberately undecided** — decision #25. There is no key
available, and unlike the parser, prose quality is not a load-bearing claim: the roster is
already decided before the model sees it, and `fakeExplainer` is what ships. So there is
nothing here worth an eval, and nothing blocked on one.

### 6.1 Seam

```ts
// src/ai/explain.ts
export type ExplainInput = {
  assignments: Assignment[]
  gaps: Gap[]
  users: User[]
}

export interface RosterExplainer {
  explain(input: ExplainInput): Promise<string>
}

// src/ai/index.ts
export function createAiClients(): { explainer: RosterExplainer }
export function hasLiveModel(): boolean
```

| File | Role |
| --- | --- |
| `explain.ts` | Interface and input type. Provider-neutral, permanent |
| `modelConfig.ts` | **The only place a model ID, endpoint or parameter appears.** Still unfilled (§13) |
| `liveExplainer.ts` | The one provider-specific file. Swapping providers replaces it and nothing else |
| `fakeExplainer.ts` | Template prose. Used by tests, and by the app whenever no model is configured |

`createAiClients()` returns the live explainer when `EXPO_PUBLIC_MODEL_API_KEY` is set
**and `modelConfig.MODEL_ID` names a model**, and the fake otherwise. Both conditions
matter: a key alone cannot switch on a provider that has not been chosen, so until §13
resolves, the fake serves every caller whether a key is present or not. `hasLiveModel()`
exposes that predicate.

**`fakeExplainer`** builds its sentence from a template over `assignments` and `gaps`, so it
is deterministic and can be asserted in a test.

The interface never throws. Failure is a value, so the manager screen always has prose.

### 6.2 Transport — plain `fetch`

Decision #33. This runs in React Native, and provider SDKs are written for Node first, so
adopting one means taking on polyfill risk for what is now a single POST request.

### 6.3 ~~The parse request~~ — removed with #38

The schema, the system prompt and the three-outcome failure taxonomy all existed to make a
model's availability output safe. There is no such output now.

### 6.4 The explain request

No schema — the output is a sentence. On any failure it falls back to `fakeExplainer`, so
the manager screen always has prose. The prompt receives the already-decided roster and is
told to describe it, never to change it (#22).

---

## 7. ~~Evaluation — `evals/`~~ — removed with #38

The eval existed to measure one thing: whether a model could turn a messy sentence into a
14-slot answer without inventing availability, and whether it left unmentioned slots alone.
Both questions belong to the parser. With no parser there is nothing to measure, so
`evals/`, `jest.eval.config.js` and the `npm run eval` script are gone.

Worth stating plainly, because it is the strongest argument for #38: **a tap cannot invent
an answer the employee did not give.** The failure mode the eval was designed to catch —
marking someone free who never said so, putting them on a shift they never agreed to — is
not mitigated by the tap grid, it is structurally absent from it. The measurement problem
disappeared along with the thing being measured.

Section numbers retained so every `§6.x` and `§7.x` reference elsewhere still resolves.

---


## 8. `src/ui/` — the design system

Governed by the Design section of CLAUDE.md. `src/ui/tokens.ts` is the only source of
colour, spacing and type; no screen contains a hex value, a pixel number or a font size.

### 8.0 States are a tint-plus-ink pair, not a saturated fill

Every state resolves to two values from `tokens.ts`: a `Tint` surface and a strong `ink`
for the text and glyph on it (`toneStyle` in `tone.ts`). Saturated fills with white text
were the first cut; tinted surfaces read brighter, let the label carry real typographic
weight, and fixed a genuine defect — white on `submitted` amber measured **3.4:1**, below
AA at the 13pt pill size. `submitted` was darkened to `#8A6200` at the same time, so every
pair now clears AA.

An `accent` blue carries primary actions and identity surfaces (avatars), which keeps the
state palette exclusively about state.

### 8.1 Two states the palette had to gain

**`preferred`** — `#0E5C40`, a deeper shade of the `available` green. "Would like to
work" is a *stronger form of yes*, not a third category, so it belongs in the same hue
family. A separate hue would read as a separate idea and would compete with `confirmed`
blue.

**`short`** — a soft rose, and now the **only** coloured-warning pair in the palette.

It originally shared its colour with `unavailable`, on the reasoning that person-states and
shift-states never need comparing inside one component. Opening the picker on an untouched
week disproved that: fourteen rose chips reading "Can't" looked like fourteen rejections, or
fourteen errors, when in fact the employee had said nothing at all.

So **`unavailable` is now neutral grey** — it is the resting value of every chip, and a
resting state should not be coloured. It also carries **no glyph**, because a ✕ on every
unpicked cell compounded the same false impression. `short` keeps the rose, because an
understaffed shift genuinely is a problem.

`available` and `preferred` are two clearly separated shades of one green (#27), so the
three states read as *nothing yet → yes → keen* rather than three unrelated colours.

**Partial vs empty is carried by text, not colour.** "1 of 2" and "0 of 2" are both
`short`. Adding a second warning hue would collide with `submitted` amber, which the
manager screen already uses for anything waiting.

### 8.2 Consequences of the CLAUDE.md rules

- **Colour never alone.** Every slot in the availability grid carries a word, not just a
  fill: `Can't` / `Can` / `Prefer`. Same for coverage: `2 of 2` / `1 of 2`.
- **48pt minimum, 62pt for the availability chip.** It is the most-tapped control in the
  app, so it is the largest. Naming the day once per row rather than in every cell buys
  back the height that costs, so all seven days fit one screen without scrolling — which is
  what makes the tap path faster than typing (#36). Cells are still never shrunk to fit.
- **System fonts only**, no font loading, so there is no splash-blocking font state.

### 8.3 Components

Small and presentational, taking a colour and a label — never a `Roster`:

`SlotCell`, `WeekGrid`, `StatusPill`, `PrimaryButton`, `Card`, plus two the original list
did not name:

- **`Screen`** — the page frame (safe area, canvas, large title, scrolling body, pinned
  footer). Every screen needs the same frame; duplicating it six times would be worse.
- **`PersonCard`** — the launch screen's way into each user. Big, avatar, chevron, and it
  sinks on touch rather than just dimming, which is what makes it read as a control rather
  than a panel.
- **`Chevron`** — drawn from two rotated borders, not a glyph. The Unicode guillemets are
  small by design, so reaching a usable size meant scaling them ~1.7×, which clipped them
  into a fat slash. Any purely geometric icon should be drawn rather than scaled out of a
  typeface.
- **`Icon`** — see §8.4.
- **`WeekSkeleton`** — an *illustration* of the grid for the empty state, not a replica. The
  first version mirrored the real grid exactly and people tried to tap it, never reaching
  the button below; it is now three short rows at half the tap height, with the action
  placed **above** it.

`SlotCell` takes a **`passive`** flag that makes a chip recede. `EmployeeHome` uses it so
one grid can carry two things at once — availability as context, allocation as the subject —
without a legend doing all the work.

`WeekGrid` takes **rows**, not a flat list of fourteen: one row per day, day named once on
the left, sessions across, with an optional tap on the day name to set both at once.

`Screen` uses React Native's own `SafeAreaView`, which 0.86 marks deprecated in favour of
`react-native-safe-area-context`. That package is not installed and #33–35 commit this
prototype to adding nothing, so the built-in is the right trade — at the cost of one
startup warning. Installing the replacement is the upgrade path whenever a dependency
becomes acceptable.

**`tone.ts` holds the state→presentation mapping**: `toneColor`, plus `prefLabel`
(`Can't`/`Can`/`Prefer`), `reasonLabel` (a `GapReason` in words), and `nextPref` (where a
tap on a slot goes). These are declared as string-literal unions rather than imported from
`src/domain/`, because §3 forbids that import — structural typing lets a screen pass a
`SlotPref` or `GapReason` straight through with no cast. Without this the mapping would be
copy-pasted into every screen, which is how the colour-plus-label rule gets broken.

An **architecture test** enforces the rules `tsc` cannot see: no domain/data/ai import
inside `src/ui/`, no hex literal outside `tokens.ts`, and no clock, storage or network in
`src/domain/`.

### 8.3a Motion — `motion.ts`

All on the native driver, so it stays smooth while the allocator runs. Deliberately short:
anything past ~250ms on a tap reads as lag rather than polish.

- **Screen enter** — fade and a 10pt rise. With no router (§12), this is the only thing
  standing in for a transition.
- **Spring press** on cards, buttons and chips. `Pressable`'s own `pressed` flag flips
  instantly, which reads as a flicker on a large surface; a spring gives it weight.
- **Change pulse** on availability chips — a tap needs a visible consequence beyond the
  colour swap, because the tints are deliberately soft.
- **Skeleton breathe** for the empty state.

`LayoutAnimation` is avoided on purpose: its support under the new architecture in RN 0.86
is unreliable, and every effect here is achievable with `Animated`.

### 8.4 Icons without an icon library — `icons.ts`

`@expo/vector-icons` would break two rules at once: #33's no-dependencies commitment, and
CLAUDE.md's "system fonts, no custom font loading" — an icon library *is* an icon font.

So `icons.ts` holds Unicode symbols from the Basic Multilingual Plane, which the system
font draws as monochrome glyphs and which therefore take `color` like any other text.
Every glyph was **rendered on device and inspected** before being adopted; two traps make
that non-optional:

- **VARIATION SELECTOR-15 (`U+FE0E`) is load-bearing.** Without it iOS draws `U+2600` as a
  colour emoji sun; with it, thin line art.
- **Nothing above `U+FFFF`.** Emoji proper (📅 👥 🔔) render in colour, ignore `color`, and
  sit on a different baseline. They are not usable as UI icons.

Icons never replace a state word — they reinforce it, so the colour-plus-label rule holds.
Where they *do* replace text it is a label, not a state: `◷ Fri 18:00` instead of "closes
Fri 18:00" (hence `DEADLINE_LABEL` dropping the word), and `✆ Jo` instead of "Worth
calling: Jo".

---

## 9. `src/screens/` and `App.tsx`

Navigation state is one discriminated union, so `activeUser` and `screen` cannot
desynchronise, and boot is a state rather than a special case:

```ts
type Nav =
  | { at: 'loading' }
  | { at: 'launch' }
  | { at: 'employee'; userId: UserId; screen: 'home' | 'capture' | 'availability' }
  | { at: 'manager'; userId: UserId; screen: 'roster' }
```

| File | Contents |
| --- | --- |
| `LoadingScreen.tsx` | Shown until `loadState()` resolves. Canvas background and the app name — no spinner needed at this size |
| `LaunchScreen.tsx` | Four entry points as `PersonCard`s; each employee shows submitted / not submitted. **Reset demo** lives here (§9.1) |
| `EmployeeHome.tsx` | **One merged week grid**: the employee's own availability recedes (`passive`), the shifts they were given come forward, and accepting one is a tap on the day itself. Declining is a separate compact list — destructive and note-bearing, so never the same tap that accepts. Empty state is an illustrative skeleton with the action above it |
| ~~`CaptureScreen.tsx`~~ | **Removed with #38.** Was the sentence path |
| `AvailabilityScreen.tsx` | The whole capture surface: day rows, tap a session to cycle, tap a day to set both, live picked-count, Clear all, save. Nothing is stored until Save (#3) |
| `ManagerScreen.tsx` | `Week 31 · 2 of 3 submitted · ◷ Fri 18:00`, coverage grid, gap cards with reason + near-misses + decline notes, Fill the week / Re-run, Publish, the explanation sentence |

`App.tsx` owns `Persisted`, `Nav`, `draft: Availability | null` (the grid's live edit), and
`refusedSlot` — which slot an amendment was refused on, so `EmployeeHome` can say why. None
of the transient state is persisted. It wires data + domain + ai.

`new Date().toISOString()` for `publish` is called here. That is the only clock in the app,
which is what keeps #21 true. Back-to-launch resets that role's screen to its default.

The manager screen calls `allocate` with `pinnedFor(roster)` — never a hand-assembled
pinned list — and requests a fresh explanation whenever it renders a roster with
assignments and `explanation === null`, which is precisely after a fill, a re-run, or a
decline.

**There is no text input and no voice input** (#38). Availability is picked on the grid,
which is the whole capture surface.

### 9.1 Reset

The launch screen carries a **Reset demo** control that calls `resetToSeed()`. Without
it the demo is single-use, which is untenable for something intended to be shown more
than once.

Two-tap confirm — the button becomes "Tap again to reset" for a few seconds — rather
than a system dialog. A native alert blocks the JS bridge and is a bad thing to trigger
mid-demo.

---

## 10. Tests — `__tests__/`

Every function in `src/domain/` has a test (CLAUDE.md). Screens and `src/ui/` are not
tested, which is why plain `ts-jest` suffices and no new library is needed.

| File | Asserts |
| --- | --- |
| `week.test.ts` | 14 slot ids in fixed order; `slotLabel`; `slotDayLabel` and `slotPartLabel` recompose into `slotLabel` for all 14; `slotsByDay` is seven days of two covering every slot once; `emptySlots` is all `unavailable` and freshly allocated |
| `availability.test.ts` | Merge keeps prior values for slots absent from the patch and overwrites present ones; `applyManualEdit`; `submissionStatus` ignores the manager |
| `allocate.test.ts` | Same input twice → deep-equal output; `preferred` beats `available`; contract-ratio tiebreak; `employeeId` tiebreak; `headcount: 2` partially filled; **the manager is never assigned**; pinned assignments never move; declined pairs excluded; `orderSlotsByScarcity` respects declines; **each of the four `GapReason`s reachable**; `nearMisses` contents; a non-submitter is not a near miss; zero submissions → all gaps, reason `no-one-available` |
| `roster.test.ts` | `emptyRoster`; **`pinnedFor` returns `[]` before publish and every assignment after**; `applyAllocation` replaces assignments and preserves `confirmed` status on pinned rows; `publish`; **`publish` twice keeps the first timestamp**; `confirmAssignment`; `declineAssignment` on a **pending** and on a **confirmed** assignment, both recording the decline; **the decline refills the reopened slot as `pending`, never re-offers it to the decliner, moves no other row, and leaves the slot short when nobody can cover**; `applyAllocation` and `declineAssignment` clear `explanation` while `confirmAssignment` preserves it; `assignmentsVisibleTo` returns `[]` before publish and the employee's rows after; all four `RosterState` values; `short` outranks `awaiting` |
| `amend.test.ts` | Confirmed slot refuses the edit; pending slot auto-declines with the `"availability changed"` note; unrelated slot edits pass through; **the auto-decline refills from the amended record, not the stale one** |
| `seed.test.ts` | **The demo invariant.** Seed + `DEMO_SUBMISSIONS` → allocate → `gaps.length === 0`, 11 assignments, manager unassigned, caps respected with the slack on Alex. Publish, confirm all → `confirmed`. Then decline `sun-am` → **the refill cannot cover it** → exactly one gap, `reason: 'all-at-contract-limit'`, `nearMisses: ['jo']`, note shown, week `short`, explanation cleared, every other row byte-identical. Then a manual Re-run changes nothing |
| `fakeAi.test.ts` | `fakeExplainer` is deterministic, describes a covered week, names the reason and the person to call on a gap, covers all four `GapReason`s readably, and never emits `undefined` |

`seed.test.ts` is what makes §5.1's seed numbers a tested artifact instead of a guess,
and it is what fails loudly if someone retunes the demand template.

---

## 11. Infrastructure to add first

Both are missing today and block the verification step:

1. `package.json` scripts:
   ```json
   "verify": "tsc --noEmit && jest",
   "test": "jest"
   ```
2. `jest.config.js` — offline, keyless:
   ```js
   module.exports = {
     preset: 'ts-jest',
     testEnvironment: 'node',
     testMatch: ['**/__tests__/**/*.test.ts'],
   }
   ```

The `eval` script and `jest.eval.config.js` went with #38.

`jest` and `ts-jest` are already in `devDependencies`. Nothing new is installed anywhere.

**One thing TypeScript 6 changed:** it no longer auto-includes every package under
`node_modules/@types`, so `tsconfig.json` needs `"types": ["jest", "node"]` or `describe`
and `expect` are undefined. `@types/node` resolves anyway, transitively via React Native's
own declarations, which makes the failure look stranger than it is.

---

## 12. Out of scope

Named, not solved:

- **Demand forecasting** (holidays, local events) — needs sales history and event data. A
  different problem.
- **Real auth** — four entry points on a launch screen. Fake the auth, make the loop real.
- **Backend, sync, notifications, multi-site.**
- **Router** — a launch screen plus one screen enum per role.
- **Rest periods, qualifications, cost** — the allocator optimises coverage only. Contract
  shifts are the single hard capacity constraint.
- **Manager-editable demand** — the shift template is seed data. Spending on the demand
  side would take money from the availability loop that is actually being tested.
- **Multi-week history, real clock** — one fixed week, one deadline label.
- **Component, snapshot and E2E tests** — the domain is where the logic lives, and it is
  fully covered.
- **Screen-reader labelling beyond the colour+label rule** — the rule is honoured; a full
  accessibility pass is not attempted.
- **Storage retry and conflict handling** — a failed write is logged and dropped.
- **LLM parsing of availability** — built, then removed. See #38 and decisions.md. Not
  "we ran out of time": a measured decision that the tap grid is both faster and safer.
- **Voice input of any kind** — went with the text field it dictated into (#38). No
  keyboard dictation to support, and no native speech SDK.
- **Prompt caching** — one short call per roster change, for the explainer only; below the
  point where it pays.

Known shortcuts, inherited from the README: the API key ships in the client
(`EXPO_PUBLIC_*` is inlined into the bundle — a demo shortcut, not a secret), and
availability is on-device only.

---

## 13. Still open

One thing, and it is open by design rather than undecided by omission:

**Which model writes the explanation sentence.** No longer gated on an eval — #38 removed
the only claim that was worth measuring — so this is now a straight pick whenever a key
exists. `src/ai/modelConfig.ts` is the one file waiting, and the app ships on
`fakeExplainer` until then. Nothing in the loop, the tests or the demo depends on the
answer.

---

## 14. Verification

Nothing is done until all four pass. Per CLAUDE.md, the `npm run verify` output gets
shown, not summarised.

**1. `npm run verify`** — after §11. `tsc --noEmit && jest`, all suites green, no network
and no API key involved. Includes `seed.test.ts`, so a green run also certifies the demo
invariant.

**2. Keyless demo.** With `EXPO_PUBLIC_MODEL_API_KEY` unset, `npx expo start`, then walk
the script:

- *Act 1* — three employees pick their availability on the grid and save. Manager shows
  `3 of 3 submitted`, Fill the week → **zero gaps** and an explanation sentence. Publish.
  Each employee accepts. The week reads **confirmed**.
- *Act 2* — one employee declines `sun-am` with a note. The refill (#15) runs
  automatically and **cannot cover it**, so the manager shows **one gap**, with reason
  `all-at-contract-limit`, the near-miss name, and the note — and a **freshly written
  explanation**, not the one from Act 1. Re-run changes nothing, which is the point:
  every other row is byte-identical.

  This is why §5.1's numbers matter more than they look. With the refill in place, a
  `sun-am` that *anyone* could cover would simply be filled and Act 2 would have no gap
  card to show. `seed.test.ts` is what guarantees the slot is genuinely uncoverable.
- *Reset* — the launch screen's Reset demo returns to a clean state, so the whole thing
  can be run again.

**3. Determinism.** Press Re-run twice with no input change and confirm the roster is
identical both times.

**4. Offline.** Turn on airplane mode and walk the whole of Act 1. Everything must work:
with #38 the capture path touches no network at all, and the only call left — the
explanation sentence — falls back to `fakeExplainer`. Nothing an employee does can fail on
a bad connection, which is what the old parse-failure fallback (#7) existed to approximate.

The keyed check that used to sit here is gone with §7: there is no parse to compare against
a real model.

---

## 15. Known deviations from this spec

Stated rather than left to be discovered. Everything here is a consequence of #38 removing
the parser, and all of it is deletion rather than design.

| Deviation | Detail |
| --- | --- |
| Orphaned parser code still in the tree | `src/domain/parseWire.ts` (81 lines), `__tests__/parseWire.test.ts` (118), `src/screens/CaptureScreen.tsx` (75), `src/ai/fakeParser.ts` (37), `src/ai/parser.ts` (13) |
| `createAiClients()` still returns a parser | Nothing calls it — `App.tsx` has no parse path — but it is still constructed, bundled and typechecked |
| `DemoSubmission.sentence` | §5.1 specifies `label`. The code still says `sentence`, whose only purpose was to be matched by `fakeParser` |
| `Availability.rawText` | §2 and §4.4 describe it as vestigial. It is written only by `mergeAvailability`, which only the seed calls |
| `fakeAi.test.ts` parser cases | Test the fake parser, which is due for removal |

These are deliberately listed together because they come out together: the last three cannot
be cleaned up while the first two exist, since the tests and the `sentence` field are what
the orphaned parser consumes.

**The app is unaffected.** None of this is reachable from any screen — the capture path is
the grid and nothing else. It is dead weight in the repository, not a defect in the
product.
