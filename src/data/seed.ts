import type {
  Availability,
  AvailabilityPatch,
  Roster,
  Shift,
  User,
  UserId,
} from '../domain/types'
import { emptyRoster } from '../domain/roster'
import { WEEK_ID } from '../domain/week'

/**
 * The shape AsyncStorage round-trips. Declared here rather than in storage.ts because
 * seedState() returns it and storage.ts imports seedState — putting it there would make
 * the two files import each other. storage.ts re-exports it, so §5.2's surface is
 * unchanged.
 */
export type Persisted = {
  schemaVersion: 1
  users: User[]
  availabilities: Availability[]
  roster: Roster
}

/**
 * Demand template — never mutated, never persisted (it is a constant, not state).
 *
 * Ten staffed sessions, 11 headcount, against 12 shifts of employee capacity: coverable
 * with exactly one shift of slack (#23). fri-pm needs two people, so "1 of 2 filled" —
 * the actual understaffing state — is representable (#14).
 *
 * The four unstaffed slots (mon-am, wed-am, fri-am, sun-pm) are deliberate: a small site
 * does not need cover in every session. The coverage grid renders them as no-demand.
 */
export const SHIFTS: Shift[] = [
  { slotId: 'mon-pm', requiredHeadcount: 1 },
  { slotId: 'tue-am', requiredHeadcount: 1 },
  { slotId: 'tue-pm', requiredHeadcount: 1 },
  { slotId: 'wed-pm', requiredHeadcount: 1 },
  { slotId: 'thu-am', requiredHeadcount: 1 },
  { slotId: 'thu-pm', requiredHeadcount: 1 },
  { slotId: 'fri-pm', requiredHeadcount: 2 },
  { slotId: 'sat-am', requiredHeadcount: 1 },
  { slotId: 'sat-pm', requiredHeadcount: 1 },
  { slotId: 'sun-am', requiredHeadcount: 1 },
]

/**
 * One manager and three employees on **different** contract shifts, so the roster shows a
 * realistic full-time / part-time / student mix rather than three interchangeable people.
 *
 * The manager has contractShifts: 0 and is never a candidate.
 */
export const USERS: User[] = [
  { id: 'ravi', name: 'Ravi', role: 'manager', contractShifts: 0 },
  { id: 'alex', name: 'Alex', role: 'employee', contractShifts: 6 },
  { id: 'jo', name: 'Jo', role: 'employee', contractShifts: 2 },
  { id: 'sam', name: 'Sam', role: 'employee', contractShifts: 4 },
]

export type DemoSubmission = {
  employeeId: UserId
  sentence: string
  patch: AvailabilityPatch // the correct parse, hand-written
}

/**
 * The single definition of the demo script, with three consumers that must not drift:
 * fakeParser (§6.1) matches on `sentence`, seed.test.ts applies `patch` to assert the
 * demo invariant, and evals/cases.ts includes them so a green eval also certifies the
 * demo.
 *
 * Note what each patch does *not* say. Jo's sentence speaks to Thursday and the weekend
 * only, so the other eight slots are absent from the patch and stay at their prior value.
 * That is the whole point of the sparse patch (#4, #5).
 */
export const DEMO_SUBMISSIONS: DemoSubmission[] = [
  {
    employeeId: 'alex',
    sentence: 'Any day except the weekend, and I’d rather do evenings.',
    patch: {
      'mon-am': 'available',
      'mon-pm': 'preferred',
      'tue-am': 'available',
      'tue-pm': 'preferred',
      'wed-am': 'available',
      'wed-pm': 'preferred',
      'thu-am': 'available',
      'thu-pm': 'preferred',
      'fri-am': 'available',
      'fri-pm': 'preferred',
      'sat-am': 'unavailable',
      'sat-pm': 'unavailable',
      'sun-am': 'unavailable',
      'sun-pm': 'unavailable',
    },
  },
  {
    // The decision doc's own example sentence.
    employeeId: 'jo',
    sentence: 'Not Thursday, but any weekend.',
    patch: {
      'thu-am': 'unavailable',
      'thu-pm': 'unavailable',
      'sat-am': 'available',
      'sat-pm': 'available',
      'sun-am': 'available',
      'sun-pm': 'available',
    },
  },
  {
    employeeId: 'sam',
    sentence: 'Weekday mornings are fine, Friday evenings too, and I’d love Sunday mornings.',
    patch: {
      'mon-am': 'available',
      'tue-am': 'available',
      'wed-am': 'available',
      'thu-am': 'available',
      'fri-am': 'available',
      'fri-pm': 'available',
      'sun-am': 'preferred',
    },
  },
]

export function seedState(): Persisted {
  return {
    schemaVersion: 1,
    users: USERS.map((u) => ({ ...u })),
    availabilities: [],
    roster: emptyRoster(WEEK_ID),
  }
}
