import { allocate, computeGaps, type AllocationContext } from '../src/domain/allocate'
import { emptyAvailability, mergeAvailability } from '../src/domain/availability'
import {
  applyAllocation,
  confirmAssignment,
  declineAssignment,
  pinnedFor,
  publish,
  rosterState,
} from '../src/domain/roster'
import type { Assignment, Availability, Roster } from '../src/domain/types'
import { WEEK_ID } from '../src/domain/week'
import { DEMO_SUBMISSIONS, SHIFTS, USERS, seedState } from '../src/data/seed'

const AT = '2026-07-28T09:00:00.000Z'

/** The three demo sentences applied exactly as the review screen would save them. */
function submittedAvailabilities(): Availability[] {
  return DEMO_SUBMISSIONS.map((s) =>
    mergeAvailability(emptyAvailability(s.employeeId, WEEK_ID), s.patch, s.sentence),
  )
}

function context(availabilities: Availability[]): AllocationContext {
  return { shifts: SHIFTS, users: USERS, availabilities }
}

function rows(assignments: Assignment[]): string[] {
  return assignments.map((a) => `${a.slotId}:${a.employeeId}:${a.status}`).sort()
}

function countFor(assignments: Assignment[], employeeId: string): number {
  return assignments.filter((a) => a.employeeId === employeeId).length
}

/** Act 1: three submissions, allocate, publish, everyone accepts. */
function actOne(): { roster: Roster; availabilities: Availability[] } {
  const availabilities = submittedAvailabilities()
  const result = allocate({
    shifts: SHIFTS,
    users: USERS,
    availabilities,
    pinned: [],
    declines: [],
  })

  let roster = applyAllocation(seedState().roster, result)
  roster = publish(roster, AT)
  for (const a of roster.assignments) {
    roster = confirmAssignment(roster, a.slotId, a.employeeId)
  }
  return { roster, availabilities }
}

describe('seedState', () => {
  it('is four users, no availabilities and an empty unpublished roster', () => {
    const state = seedState()
    expect(state.schemaVersion).toBe(1)
    expect(state.users).toHaveLength(4)
    expect(state.availabilities).toEqual([])
    expect(state.roster).toEqual({
      weekId: WEEK_ID,
      assignments: [],
      declines: [],
      publishedAt: null,
      explanation: null,
    })
  })

  it('has one manager who can never be a candidate', () => {
    const managers = seedState().users.filter((u) => u.role === 'manager')
    expect(managers).toHaveLength(1)
    expect(managers[0].contractShifts).toBe(0)
  })

  it('gives the three employees different contract shifts', () => {
    const caps = seedState()
      .users.filter((u) => u.role === 'employee')
      .map((u) => u.contractShifts)
    expect(caps).toHaveLength(3)
    expect(new Set(caps).size).toBe(3)
  })

  it('does not hand out a shared users array', () => {
    seedState().users[0].name = 'mutated'
    expect(seedState().users[0].name).toBe('Ravi')
  })
})

describe('the demand template', () => {
  it('is coverable with exactly one shift of slack', () => {
    const demand = SHIFTS.reduce((n, s) => n + s.requiredHeadcount, 0)
    const capacity = USERS.filter((u) => u.role === 'employee').reduce(
      (n, u) => n + u.contractShifts,
      0,
    )
    expect(demand).toBe(11)
    expect(capacity).toBe(12)
    expect(demand).toBeLessThan(capacity)
  })

  it('includes a shift needing more than one person', () => {
    expect(SHIFTS.some((s) => s.requiredHeadcount > 1)).toBe(true)
  })

  it('never lists the same slot twice', () => {
    expect(new Set(SHIFTS.map((s) => s.slotId)).size).toBe(SHIFTS.length)
  })
})

describe('DEMO_SUBMISSIONS', () => {
  it('is exactly three, one per employee', () => {
    expect(DEMO_SUBMISSIONS).toHaveLength(3)
    const employeeIds = USERS.filter((u) => u.role === 'employee').map((u) => u.id)
    expect(DEMO_SUBMISSIONS.map((s) => s.employeeId).sort()).toEqual([...employeeIds].sort())
  })

  it('leaves slots the sentence did not speak to out of the patch', () => {
    const jo = DEMO_SUBMISSIONS.find((s) => s.employeeId === 'jo')
    // 'Not Thursday, but any weekend' speaks to Thursday and the weekend only
    expect(Object.keys(jo!.patch).sort()).toEqual([
      'sat-am',
      'sat-pm',
      'sun-am',
      'sun-pm',
      'thu-am',
      'thu-pm',
    ])
  })

  it('never leaves an unmentioned slot silently available', () => {
    for (const submission of DEMO_SUBMISSIONS) {
      const availability = mergeAvailability(
        emptyAvailability(submission.employeeId, WEEK_ID),
        submission.patch,
        submission.sentence,
      )
      for (const [slotId, pref] of Object.entries(availability.slots)) {
        if (!(slotId in submission.patch)) expect(pref).toBe('unavailable')
      }
    }
  })
})

describe('the demo invariant — Act 1', () => {
  it('covers the whole week with zero gaps', () => {
    const result = allocate({
      shifts: SHIFTS,
      users: USERS,
      availabilities: submittedAvailabilities(),
      pinned: [],
      declines: [],
    })
    expect(result.gaps).toEqual([])
    expect(result.assignments).toHaveLength(11)
  })

  it('never assigns the manager', () => {
    const result = allocate({
      shifts: SHIFTS,
      users: USERS,
      availabilities: submittedAvailabilities(),
      pinned: [],
      declines: [],
    })
    expect(result.assignments.some((a) => a.employeeId === 'ravi')).toBe(false)
  })

  it('respects every contract cap, and leaves the slack on Alex', () => {
    const { roster } = actOne()
    expect(countFor(roster.assignments, 'alex')).toBe(5) // cap 6 — one spare
    expect(countFor(roster.assignments, 'jo')).toBe(2) // cap 2 — at limit
    expect(countFor(roster.assignments, 'sam')).toBe(4) // cap 4 — at limit
  })

  it('reads as fully confirmed once everyone accepts', () => {
    const { roster, availabilities } = actOne()
    expect(rosterState(roster, SHIFTS, USERS, availabilities)).toBe('confirmed')
  })

  it('is deterministic — allocating twice gives a byte-identical result', () => {
    const input = {
      shifts: SHIFTS,
      users: USERS,
      availabilities: submittedAvailabilities(),
      pinned: [],
      declines: [],
    }
    expect(allocate(input)).toEqual(allocate(input))
  })
})

describe('the demo invariant — Act 2', () => {
  /** Whoever holds sun-am after Act 1 is the one who declines it. */
  function actTwo(): { roster: Roster; availabilities: Availability[]; decliner: string } {
    const { roster, availabilities } = actOne()
    const sunAm = roster.assignments.find((a) => a.slotId === 'sun-am')
    if (!sunAm) throw new Error('sun-am was not covered by Act 1')

    return {
      roster: declineAssignment(
        roster,
        'sun-am',
        sunAm.employeeId,
        context(availabilities),
        'away that weekend',
      ),
      availabilities,
      decliner: sunAm.employeeId,
    }
  }

  it('sun-am is covered by Sam, who prefers it', () => {
    const { roster } = actOne()
    expect(roster.assignments).toContainEqual({
      slotId: 'sun-am',
      employeeId: 'sam',
      status: 'confirmed',
    })
  })

  it('the automatic refill cannot cover the declined slot', () => {
    const { roster } = actTwo()
    expect(roster.assignments.some((a) => a.slotId === 'sun-am')).toBe(false)
  })

  it('leaves exactly one gap, at sun-am, because everyone else is at their limit', () => {
    const { roster, availabilities } = actTwo()
    const gaps = computeGaps({
      shifts: SHIFTS,
      users: USERS,
      availabilities,
      assignments: roster.assignments,
      declines: roster.declines,
    })

    expect(gaps).toEqual([
      { slotId: 'sun-am', shortfall: 1, reason: 'all-at-contract-limit', nearMisses: ['jo'] },
    ])
  })

  it('shows the note and turns the week short', () => {
    const { roster, availabilities, decliner } = actTwo()
    expect(roster.declines).toEqual([
      { slotId: 'sun-am', employeeId: decliner, note: 'away that weekend' },
    ])
    expect(rosterState(roster, SHIFTS, USERS, availabilities)).toBe('short')
  })

  it('clears the explanation so no stale sentence survives the decline', () => {
    const { roster } = actTwo()
    expect(roster.explanation).toBeNull()
  })

  it('moves nothing but sun-am — every other row is byte-identical', () => {
    const { roster: before } = actOne()
    const { roster: after } = actTwo()

    const expected = rows(before.assignments).filter((r) => !r.startsWith('sun-am:'))
    expect(rows(after.assignments)).toEqual(expected)
  })

  it('a manual Re-run afterwards changes nothing at all', () => {
    const { roster, availabilities } = actTwo()
    const rerun = applyAllocation(
      roster,
      allocate({
        shifts: SHIFTS,
        users: USERS,
        availabilities,
        pinned: pinnedFor(roster),
        declines: roster.declines,
      }),
    )
    expect(rows(rerun.assignments)).toEqual(rows(roster.assignments))
  })

  it('keeps every confirmed row confirmed through the decline and the re-run', () => {
    const { roster } = actTwo()
    expect(roster.assignments.every((a) => a.status === 'confirmed')).toBe(true)
  })
})
