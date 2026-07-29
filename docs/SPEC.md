# SPEC: availability → allocation → confirmation

Implementation spec for the loop described in [decisions.md](./decisions.md). Every
decision below was made deliberately; the rationale column exists so a reviewer can tell
a choice from an accident.

Read <https://docs.expo.dev/versions/v57.0.0/> before writing code (see AGENTS.md).

---

## 1. Decisions

| # | Decision | Why |
| --- | --- | --- |
| 1 | Availability is a **day × named-slot grid** (14 slots), not time intervals | The model picks from a closed set, so its output is validatable and allocation is a dictionary lookup instead of interval arithmetic |
| 2 | **Tri-state** per slot: `unavailable` / `available` / `preferred` | Models "not Thursday, but any weekend" on one axis. `preferred` only breaks ties — it never overrides coverage |
| 3 | Employee **always** reviews an editable draft before save | Wrong parses become the employee's to catch, not the manager's. One extra tap on every submission, deliberately |
| 4 | Second submission **merges** — only mentioned slots change | How people actually amend by text. Forces the wire format in #5 |
| 5 | Wire format is **dense**: all 14 keys, 4th value `unmentioned` | Makes "the model omitted a slot" a detectable validation error instead of silent data loss |
| 6 | Wire validation is a **hand-written pure function** in `src/domain/` | No new dependency for 14 known enum keys, and the fuzziest input in the system gets unit tests |
| 7 | Parse failure **falls through to the manual grid** | Submission never fails. The riskiest assumption is that employees submit at all — that can't be gated on network quality in a break room |
| 8 | `src/ai/` sits behind an **injected interface + canned fake** | `npm run verify` needs no network and no key; a reviewer can clone this and demo it keyless. Also makes the provider swappable — see #25 |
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
| 25 | **Model and provider deliberately undecided**; one file pair is provider-specific | No Anthropic key available. The whole app builds and tests against the fake, so the choice is deferrable to an eval (§7) rather than a guess |
| 26 | Eval scores **invented availability separately** from invented unavailability | One is putting someone on a shift they never agreed to; the other costs a gap. Averaging them hides the dangerous one |
| 27 | `preferred` is a **deeper shade of the available green** | It's a stronger form of "yes", not a third category. A third hue would compete with `confirmed` blue |
| 28 | `short` **reuses the unavailable red**; partial vs empty is shown in **text** | Person-states and shift-states never need comparing inside one component, and the colour+label rule makes it unambiguous |
| 29 | `explanation` is **cleared whenever coverage changes** | Otherwise the AI's sentence describes a roster that no longer exists — a stale line on stage during Act 2 |
| 30 | `publish` is **idempotent**; there is no second publish | Once the roster is out, later fills are visible immediately. A "republish" step would carry no meaning |
| 31 | Employees see **no assignments before publish** | The manager's draft is private. Enforced in domain, not left to a screen |
| 32 | Eval covers a **cheap and a strong model from each provider** | Four models is a clean 2×2 for maybe 180 calls. The real question is whether the cheap tier holds the unmentioned rule (§7.2) |
| 33 | Network calls use **plain `fetch`**, no provider SDK | Two POSTs, a validator we already own, and React Native makes Node-first SDKs a real risk for no matching gain |
| 34 | The eval runs on **jest with its own config** | jest and ts-jest are already installed and already handle TypeScript. Zero new dependencies |
| 35 | Voice is the **platform keyboard's dictation button** | A native speech module would likely need a development build, breaking the README's "scan the QR code with Expo Go" path — which is one of this prototype's real strengths |

**Net effect of #33–35: the prototype adds no dependencies at all.** For something a
reviewer will clone and run, that is worth protecting.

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

/** Wire preference. Four states — `unmentioned` never reaches storage. */
export type WireSlotPref = SlotPref | 'unmentioned'

/** Model output: every SlotId present. Absence is a validation error. */
export type WirePatch = { slots: Record<SlotId, WireSlotPref> }

/** Post-validation: only the slots the sentence actually spoke to. */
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
export const DEADLINE_LABEL: string                // 'closes Fri 18:00' — display only
export const SLOT_IDS: readonly SlotId[]           // 14, fixed order mon-am … sun-pm
export function slotLabel(slotId: SlotId): string   // 'Mon morning'
export function emptySlots(): Record<SlotId, SlotPref>   // every slot 'unavailable'
```

`emptySlots()` defaults to `unavailable`: the absence of a statement is never read as
consent. `SLOT_IDS` order is the deterministic tiebreak for slot ordering in §4.3.

### 4.2 `parseWire.ts`

```ts
export type ParseFailure = {
  kind: 'not-an-object' | 'missing-slot' | 'unknown-key' | 'bad-value'
  detail: string
}

export type WireParseResult =
  | { ok: true; patch: AvailabilityPatch }
  | { ok: false; error: ParseFailure }

export function parseWireResponse(raw: unknown): WireParseResult
```

Validates that `raw` is an object with a `slots` object holding **exactly** the 14
`SlotId` keys, each one of the four `WireSlotPref` values. Then drops every
`unmentioned` entry and returns the sparse `AvailabilityPatch`. This is the only place
the 4-state wire type becomes the 3-state stored type.

The provider enforces the same schema server-side (§6.3), so this looks redundant. It
isn't: it also covers a truncated response, a refusal, a length cut-off, a proxy
returning HTML, and the fake parser — and CLAUDE.md requires every domain function to
have a test. It is also the scoring gate for the eval (§7).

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

`mergeAvailability` overwrites only the slots present in `patch`, appends `rawText`, and
leaves everything else at its prior value — decision #4, resting on #5.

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
  sentence: string
  patch: AvailabilityPatch                // the correct parse, hand-written
}
export const DEMO_SUBMISSIONS: DemoSubmission[]   // exactly three

export function seedState(): Persisted    // 4 users, empty availabilities, empty roster
```

Four users: one manager (`contractShifts: 0`, never a candidate) and three employees
with **different** contract shifts, so the roster shows a realistic full-time/student
mix rather than three interchangeable people.

**`DEMO_SUBMISSIONS` is the single definition of the demo script**, and it has three
consumers that must not drift apart:

- `fakeParser` (§6.1) matches on `sentence` and returns `patch`
- `seed.test.ts` (§10) applies the patches to assert the demo invariant
- `evals/cases.ts` (§7.3) includes them, so a green eval also certifies the demo

Defining them in three places would guarantee they eventually disagree, and the failure
would surface on stage.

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

**The model and provider are deliberately undecided** — decision #25. There is no
Anthropic key available; the candidates are OpenAI and Gemini models, chosen by the eval
in §7. Everything here except §6.3's envelope is provider-neutral, and the whole app
builds, demos and tests without any of it.

### 6.1 Seams

```ts
// src/ai/parser.ts
export type ParseOutcome =
  | { ok: true; patch: AvailabilityPatch }
  | { ok: false; reason: 'no-key' | 'network' | 'bad-response'; detail?: string }

export interface AvailabilityParser {
  parse(text: string, weekId: string): Promise<ParseOutcome>
}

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
export function createAiClients(): { parser: AvailabilityParser; explainer: RosterExplainer }
```

| File | Role |
| --- | --- |
| `parser.ts`, `explain.ts` | Interfaces and result types. Provider-neutral, permanent |
| `modelConfig.ts` | **The only place a model ID, endpoint or parameter appears.** Filled in from §7's result |
| `liveParser.ts`, `liveExplainer.ts` | The one provider-specific pair. Swapping providers replaces these two files and nothing else |
| `fakeParser.ts`, `fakeExplainer.ts` | Canned answers. Used by tests, and by the app whenever no key is present |

`createAiClients()` returns the live pair when `EXPO_PUBLIC_MODEL_API_KEY` is set **and
`modelConfig.MODEL_ID` names a model**, and the fakes otherwise. Both conditions matter: a
key alone cannot switch on a provider that §7 has not chosen yet, so until §13 resolves,
the fakes serve every caller whether a key is present or not. `hasLiveModel()` exposes
that predicate.

**`fakeParser`** looks the input up in `DEMO_SUBMISSIONS` (§5.1) by normalised sentence.
On a miss it returns a small plausible patch — two or three weekday-evening slots — never
an empty one. An empty patch would open a blank grid and read as a bug to anyone typing
their own sentence during a demo.

**`fakeExplainer`** builds its sentence from a template over `assignments` and `gaps`, so
it is deterministic and can be asserted in a test.

Neither interface throws. Failure is a value, which is what lets the review screen fall
through to the manual grid (decision #7) instead of the app showing an error.

### 6.2 Transport — plain `fetch`

Decision #33. Not only to avoid installing something without asking: this runs in React
Native, and provider SDKs are written for Node first, so adopting one means taking on
polyfill risk for what is two POST requests. The usual payoff — typed errors and typed
schema config — is small here, because `parseWireResponse` already does the real safety
work and the failure taxonomy has exactly three outcomes.

The eval harness runs in Node rather than on a phone, so it could use an SDK; that would
be a separate, contained decision and is not currently planned.

### 6.3 The parse request

Provider-specific, so written once §7 has a winner. What is **fixed now**, independent of
provider:

- **The schema.** One object with a single `slots` property, whose 14 properties are the
  `SlotId`s, each constrained to the enum
  `['unavailable','available','preferred','unmentioned']`, with all 14 listed as required
  and additional properties forbidden at both levels. Both OpenAI's structured outputs
  and Gemini's response-schema mode express exactly this shape; the syntax differs and
  gets verified against current provider docs at implementation time.
- **The system prompt** must state: return all 14 keys; use `unmentioned` for any slot
  the sentence did not speak to; never infer availability from silence.
- **Response handling, in this order:**
  1. HTTP not ok → `{ ok: false, reason: 'network' }`. Auth and rate-limit failures land
     here too — the user-facing outcome is identical: the grid opens.
  2. The response was refused, filtered, or cut off by a length limit → `bad-response`.
     Checked **before** reading any content, because on those paths the content field is
     empty or partial.
  3. Parse the text as JSON, hand to `parseWireResponse`, map its result.
- **Sampling is set for determinism, not variety.** This is extraction, not writing.

Fixing the schema and the failure taxonomy now is what makes the provider choice a
one-file change later.

### 6.4 The explain request

Same provider, no schema — the output is a sentence. On any failure it falls back to
`fakeExplainer`, so the manager screen always has prose. The prompt receives the
already-decided roster and is told to describe it, never to change it.

---

## 7. Evaluation — `evals/`

The parse step is the one place the decision doc claims AI is load-bearing, so it is the
one place worth measuring. This is also what keeps the model choice reversible: a swap
six months from now is "change one string, re-run, compare two tables" instead of a leap
of faith.

```
evals/cases.ts        hand-labelled cases: sentence + expected 14-slot answer
evals/run.eval.ts     runs each case against each candidate, prints the table
jest.eval.config.js   its own config: matches evals/, long testTimeout
```

`npm run eval` runs jest against that second config — decision #34, no new dependency.
The default config in §11 matches `__tests__/` only, so **`npm run verify` never picks up
the eval**, which is what keeps verify offline and keyless. Results are printed with
`console.log`, not asserted: an eval is a measurement, not a pass/fail.

### 7.1 Candidates

A cheap tier and a strong tier from each of OpenAI and Gemini — four models, roughly 180
calls in total. Exact model names get confirmed against each provider's current docs when
the harness is written, rather than recalled; they are renamed and retired faster than any
training data keeps up.

### 7.2 The gate, before any scoring

**Can the candidate hold the dense 14-key contract at all?** A model that can't is
disqualified rather than merely lower-scoring, because working around it would mean
changing the wire format — the one thing built to stay stable, and the only change in
this design that ripples through the validator, the merge logic and the tests.

### 7.3 What is scored

Separately, never averaged into one number:

| Metric | Why it stands alone |
| --- | --- |
| **Schema validity** | Binary, via `parseWireResponse`. The validator we build anyway is the scoring gate |
| **Invented availability** | Marked someone free who never said so. Puts a person on a shift they didn't agree to — the worst failure the system has |
| **Invented unavailability** | Marked someone busy who never said so. Costs a gap. Annoying, not harmful |
| **Unmentioned discipline** | On a sentence about one day, are the other 13 slots left `unmentioned`? This is the failure that silently wipes a week during an amendment. A model can look good on average and fail here |
| **Consistency** | Each case run three times. Identical input giving different answers is a bad experience even with the review screen catching it |
| **Latency and cost per call** | The bet is that submitting feels as cheap as a chat message |

**Read the unmentioned column first.** Every current model will manage "not Thursday, but
any weekend" — comprehension is not the discriminator. What separates them is resisting
helpfulness: given "actually Saturday's off now", a weaker model tends to fill in the
whole week rather than leaving thirteen slots alone. That is an instruction-following
trait, and it is the one that costs a user their availability.

### 7.4 Cases

Twelve to twenty, hand-labelled. Hand-labelling is the real cost of this section. The
set must include:

- The doc's own example — *"not Thursday, but any weekend"*
- An amendment naming one day only — *"actually Saturday's off now"* (the unmentioned test)
- Preference separated from availability — *"I'd rather do evenings but I can do anything"*
- An exception clause — *"any day except Wednesday, and weekends evenings only"*
- A time that must round to a slot — *"free after 3 on Thursday"*
- Self-contradiction — *"I can do Monday — actually no, not Monday"*
- Whole week — *"I'm free all week"*
- Not about scheduling — *"hi, is the rota out yet?"* → all `unmentioned`, no invented week
- An unknowable reference — *"same as last week"* → must fail cleanly
- **`DEMO_SUBMISSIONS` (§5.1)**, so a green eval also certifies the demo

### 7.5 Recording the result

The winner goes in two places, with different content:

- **`decisions.md`** — which models were tested, the numbers, which was chosen and why.
  It belongs under the existing "where AI earns its place" section, as evidence for the
  argument already made there.
- **`src/ai/modelConfig.ts` and §6.3** — the model ID, endpoint and parameters. One
  source of truth for the implementation.

---

## 8. `src/ui/` — the design system

Governed by the Design section of CLAUDE.md. `src/ui/tokens.ts` is the only source of
colour, spacing and type; no screen contains a hex value, a pixel number or a font size.

### 8.1 Two states the palette had to gain

**`preferred`** — `#0E5C40`, a deeper shade of the `available` green. "Would like to
work" is a *stronger form of yes*, not a third category, so it belongs in the same hue
family. A separate hue would read as a separate idea and would compete with `confirmed`
blue.

**`short`** — deliberately the same red as `unavailable`. The two describe different
subjects (a person's answer vs a shift's deficit) and never need distinguishing inside a
single component: the availability grid shows people, the coverage grid shows shifts. The
colour-plus-label rule makes it unambiguous wherever they do appear on one screen.

**Partial vs empty is carried by text, not colour.** "1 of 2" and "0 of 2" are both
`short`. Adding a second warning hue would collide with `submitted` amber, which the
manager screen already uses for anything waiting.

### 8.2 Consequences of the CLAUDE.md rules

- **Colour never alone.** Every slot in the availability grid carries a word, not just a
  fill: `Can't` / `Can` / `Prefer`. Same for coverage: `2 of 2` / `1 of 2`.
- **48pt minimum.** Fourteen slots at 48pt is seven rows of two — roughly 340pt plus
  spacing, so the employee's availability grid scrolls rather than compressing. Cells are
  never shrunk to fit a screen.
- **System fonts only**, no font loading, so there is no splash-blocking font state.

### 8.3 Components

Small and presentational, taking a colour and a label — never a `Roster`:

`SlotCell`, `WeekGrid`, `StatusPill`, `PrimaryButton`, `Card`.

---

## 9. `src/screens/` and `App.tsx`

Navigation state is one discriminated union, so `activeUser` and `screen` cannot
desynchronise, and boot is a state rather than a special case:

```ts
type Nav =
  | { at: 'loading' }
  | { at: 'launch' }
  | { at: 'employee'; userId: UserId; screen: 'home' | 'capture' | 'review' }
  | { at: 'manager'; userId: UserId; screen: 'roster' }
```

| File | Contents |
| --- | --- |
| `LoadingScreen.tsx` | Shown until `loadState()` resolves. Canvas background and the app name — no spinner needed at this size |
| `LaunchScreen.tsx` | Four entry points; each employee card shows submitted / not submitted. **Reset demo** lives here (§9.1) |
| `EmployeeHome.tsx` | My shifts (from `assignmentsVisibleTo` — empty before publish), confirm / decline with note, my availability grid, "add availability", back to launch |
| `CaptureScreen.tsx` | `TextInput` + submit; `parsing…` state |
| `ReviewScreen.tsx` | Draft grid, tap to cycle a slot, confirm. Also the parse-failure destination, with a banner and the raw text preserved |
| `ManagerScreen.tsx` | `Week 31 · 2 of 3 submitted · closes Fri 18:00`, coverage grid, gap cards with reason + near-misses + decline notes, Fill the week / Re-run, Publish, the explanation sentence |

`App.tsx` owns `Persisted`, `Nav`, and `reviewDraft: Availability | null`, and wires
data + domain + ai. Back-to-launch resets that role's screen to its default.

The manager screen calls `allocate` with `pinnedFor(roster)` — never a hand-assembled
pinned list — and requests a fresh explanation whenever it renders a roster with
assignments and `explanation === null`, which is precisely after a fill, a re-run, or a
decline.

**Voice input is the platform keyboard's dictation button** (decision #35). The
`TextInput` receives text either way, which is exactly the doc's "voice is text with an
extra step in front", at zero dependency cost — and it keeps the app runnable in Expo Go,
which a native speech module would likely break.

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
| `week.test.ts` | 14 slot ids in fixed order; `slotLabel`; `emptySlots` is all `unavailable` |
| `parseWire.test.ts` | Valid dense patch; `unmentioned` dropped; missing key, unknown key, bad enum value, `null`, string-instead-of-object, truncated JSON each return the right `ParseFailure.kind` |
| `availability.test.ts` | Merge keeps prior values for unmentioned slots and overwrites mentioned ones; `rawText` appends; `applyManualEdit`; `submissionStatus` ignores the manager |
| `allocate.test.ts` | Same input twice → deep-equal output; `preferred` beats `available`; contract-ratio tiebreak; `employeeId` tiebreak; `headcount: 2` partially filled; **the manager is never assigned**; pinned assignments never move; declined pairs excluded; `orderSlotsByScarcity` respects declines; **each of the four `GapReason`s reachable**; `nearMisses` contents; a non-submitter is not a near miss; zero submissions → all gaps, reason `no-one-available` |
| `roster.test.ts` | `emptyRoster`; **`pinnedFor` returns `[]` before publish and every assignment after**; `applyAllocation` replaces assignments and preserves `confirmed` status on pinned rows; `publish`; **`publish` twice keeps the first timestamp**; `confirmAssignment`; `declineAssignment` on a **pending** and on a **confirmed** assignment, both recording the decline; **the decline refills the reopened slot as `pending`, never re-offers it to the decliner, moves no other row, and leaves the slot short when nobody can cover**; `applyAllocation` and `declineAssignment` clear `explanation` while `confirmAssignment` preserves it; `assignmentsVisibleTo` returns `[]` before publish and the employee's rows after; all four `RosterState` values; `short` outranks `awaiting` |
| `amend.test.ts` | Confirmed slot refuses the edit; pending slot auto-declines with the `"availability changed"` note; unrelated slot edits pass through; **the auto-decline refills from the amended record, not the stale one** |
| `seed.test.ts` | **The demo invariant.** Seed + `DEMO_SUBMISSIONS` → allocate → `gaps.length === 0`, 11 assignments, manager unassigned, caps respected with the slack on Alex. Publish, confirm all → `confirmed`. Then decline `sun-am` → **the refill cannot cover it** → exactly one gap, `reason: 'all-at-contract-limit'`, `nearMisses: ['jo']`, note shown, week `short`, explanation cleared, every other row byte-identical. Then a manual Re-run changes nothing |
| `fakeAi.test.ts` | `fakeParser` returns the right patch for each `DEMO_SUBMISSIONS` sentence and a non-empty patch on a miss; `fakeExplainer` is deterministic |

`seed.test.ts` is what makes §5.1's seed numbers a tested artifact instead of a guess,
and it is what fails loudly if someone retunes the demand template.

---

## 11. Infrastructure to add first

All three are missing today and block the verification step:

1. `package.json` scripts:
   ```json
   "verify": "tsc --noEmit && jest",
   "test": "jest",
   "eval": "jest --config jest.eval.config.js"
   ```
2. `jest.config.js` — the default, offline, keyless run:
   ```js
   module.exports = {
     preset: 'ts-jest',
     testEnvironment: 'node',
     testMatch: ['**/__tests__/**/*.test.ts'],
   }
   ```
3. `jest.eval.config.js` — network, real keys, slow:
   ```js
   module.exports = {
     preset: 'ts-jest',
     testEnvironment: 'node',
     testMatch: ['**/evals/**/*.eval.ts'],
     testTimeout: 120000,
   }
   ```

`jest` and `ts-jest` are already in `devDependencies`. Nothing new is installed — and per
decisions #33–35, nothing new is installed anywhere else either.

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
- **Automatic provider fallback on a refused request** — the app already degrades to the
  manual grid on any parse failure, so a second provider would add complexity for no
  user-visible gain.
- **Prompt caching** — one short call per submission; below the point where it pays.
- **A native speech SDK** — decision #35.

Known shortcuts, inherited from the README: the API key ships in the client
(`EXPO_PUBLIC_*` is inlined into the bundle — a demo shortcut, not a secret), and
availability is on-device only.

---

## 13. Still open

One thing, and it is open by design rather than undecided by omission:

**Which model wins.** Answered by running §7. Until then the app runs on the fakes, and
`src/ai/modelConfig.ts` is the only file waiting on the answer.

---

## 14. Verification

Nothing is done until all four pass. Per CLAUDE.md, the `npm run verify` output gets
shown, not summarised.

**1. `npm run verify`** — after §11. `tsc --noEmit && jest`, all suites green, no network
and no API key involved. Includes `seed.test.ts`, so a green run also certifies the demo
invariant.

**2. Keyless demo.** With `EXPO_PUBLIC_MODEL_API_KEY` unset, `npx expo start`, then walk
the script:

- *Act 1* — three employees submit; each sees a parsed draft and confirms. Manager shows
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

**3. Keyed check.** Once §7 has a winner and a key is set: resubmit one sentence and get
a real parse and a real explanation. Then enable airplane mode and submit again — the
banner appears, the grid opens, the raw text is preserved, and submission still succeeds.

**4. Determinism.** Press Re-run twice with no input change and confirm the roster is
identical both times.
