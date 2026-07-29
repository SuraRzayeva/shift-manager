import { allocate, computeGaps, type AllocationContext } from './allocate'
import type {
  AllocationResult,
  Assignment,
  Availability,
  Roster,
  RosterState,
  Shift,
  SlotId,
  User,
  UserId,
} from './types'

export function emptyRoster(weekId: string): Roster {
  return { weekId, assignments: [], declines: [], publishedAt: null, explanation: null }
}

/**
 * SPEC #11. A draft is the manager's private workspace and re-runs from scratch; once
 * published, every assignment is immovable — pending as well as confirmed. Pinning only
 * the confirmed ones would let a re-run silently reassign a shift an employee has
 * already been shown. Lives here so no screen can get the rule wrong.
 */
export function pinnedFor(roster: Roster): Assignment[] {
  if (roster.publishedAt === null) return []
  return roster.assignments.map((a) => ({ ...a }))
}

/**
 * Replaces assignments wholesale. Safe precisely because allocate() was seeded with the
 * pinned set and returns it back unchanged, so every pinned row — and its confirmed
 * status — survives the replace.
 *
 * Clears the explanation: anything that changes who works when invalidates the sentence
 * describing it (#29).
 */
export function applyAllocation(roster: Roster, result: AllocationResult): Roster {
  return {
    ...roster,
    assignments: result.assignments.map((a) => ({ ...a })),
    explanation: null,
  }
}

/** Idempotent — a second publish keeps the first timestamp. There is no republish (#30). */
export function publish(roster: Roster, at: string): Roster {
  if (roster.publishedAt !== null) return roster
  return { ...roster, publishedAt: at }
}

export function setExplanation(roster: Roster, explanation: string): Roster {
  return { ...roster, explanation }
}

/** Does not clear the explanation — confirming changes nobody's shift. */
export function confirmAssignment(
  roster: Roster,
  slotId: SlotId,
  employeeId: UserId,
): Roster {
  return {
    ...roster,
    assignments: roster.assignments.map((a) =>
      a.slotId === slotId && a.employeeId === employeeId
        ? { ...a, status: 'confirmed' as const }
        : a,
    ),
  }
}

/**
 * Works on pending and confirmed alike — declining something already confirmed is the
 * normal case (it is what Act 2 of the demo does).
 *
 * Three things in one function, so none of them can be forgotten by a caller (#17):
 *
 * 1. Removes the assignment, which reopens the slot.
 * 2. Records the decline, which stops the allocator re-offering it to the same person.
 * 3. **Refills the slot immediately** from whoever else is free.
 *
 * Step 3 is what makes #15 true — "the manager isn't a bottleneck on every decline".
 * The refill runs against `pinnedFor`, so it can only ever *fill* the reopened slot;
 * every other assignment, pending or confirmed, is immovable (#11). If nobody else can
 * cover it, the slot stays short and surfaces as a gap with a reason.
 */
export function declineAssignment(
  roster: Roster,
  slotId: SlotId,
  employeeId: UserId,
  ctx: AllocationContext,
  note?: string,
): Roster {
  const declines = roster.declines.filter(
    (d) => !(d.slotId === slotId && d.employeeId === employeeId),
  )
  declines.push(note === undefined ? { slotId, employeeId } : { slotId, employeeId, note })

  const reopened: Roster = {
    ...roster,
    assignments: roster.assignments.filter(
      (a) => !(a.slotId === slotId && a.employeeId === employeeId),
    ),
    declines,
    explanation: null,
  }

  // Nothing has been communicated before publish, so there is no board to refill around —
  // and a draft re-runs freely anyway. Employees cannot see assignments before publish
  // (#31), so in practice this branch is unreachable from the UI.
  if (reopened.publishedAt === null) return reopened

  return applyAllocation(
    reopened,
    allocate({
      shifts: ctx.shifts,
      users: ctx.users,
      availabilities: ctx.availabilities,
      pinned: pinnedFor(reopened),
      declines: reopened.declines,
    }),
  )
}

/** [] before publish — the manager's draft is private (#31), enforced here not in a screen. */
export function assignmentsVisibleTo(roster: Roster, employeeId: UserId): Assignment[] {
  if (roster.publishedAt === null) return []
  return roster.assignments
    .filter((a) => a.employeeId === employeeId)
    .map((a) => ({ ...a }))
}

/**
 * Precedence: draft → short → awaiting → confirmed.
 *
 * `short` outranks `awaiting` because an unfilled shift is the more urgent fact. A
 * decline moves confirmed → short with no transition code at all, because gaps are
 * derived rather than stored (#19).
 */
export function rosterState(
  roster: Roster,
  shifts: Shift[],
  users: User[],
  availabilities: Availability[],
): RosterState {
  if (roster.publishedAt === null) return 'draft'

  const gaps = computeGaps({
    shifts,
    users,
    availabilities,
    assignments: roster.assignments,
    declines: roster.declines,
  })
  if (gaps.length > 0) return 'short'

  if (roster.assignments.some((a) => a.status === 'pending')) return 'awaiting'
  return 'confirmed'
}
