import { allocate, type AllocationContext } from '../src/domain/allocate'
import { applyManualEdit, emptyAvailability } from '../src/domain/availability'
import {
  applyAllocation,
  assignmentsVisibleTo,
  confirmAssignment,
  declineAssignment,
  emptyRoster,
  pinnedFor,
  publish,
  rosterState,
  setExplanation,
} from '../src/domain/roster'
import type {
  Assignment,
  Availability,
  Roster,
  Shift,
  SlotId,
  SlotPref,
  User,
} from '../src/domain/types'
import { WEEK_ID } from '../src/domain/week'

const AT = '2026-07-28T09:00:00.000Z'

function employee(id: string, contractShifts: number): User {
  return { id, name: id, role: 'employee', contractShifts }
}

function availableFor(employeeId: string, prefs: Partial<Record<SlotId, SlotPref>>): Availability {
  let a = emptyAvailability(employeeId, WEEK_ID)
  for (const [slotId, pref] of Object.entries(prefs)) {
    a = applyManualEdit(a, slotId as SlotId, pref as SlotPref)
  }
  return a
}

const SHIFTS: Shift[] = [
  { slotId: 'mon-am', requiredHeadcount: 1 },
  { slotId: 'tue-am', requiredHeadcount: 1 },
]

/** alex covers mon-am, jo covers tue-am, and nobody can cover for the other. */
const CTX = {
  shifts: SHIFTS,
  users: [employee('alex', 3), employee('jo', 3)],
  availabilities: [
    availableFor('alex', { 'mon-am': 'available' }),
    availableFor('jo', { 'tue-am': 'available' }),
  ],
}

/** As CTX, but sam can also cover mon-am — so a decline there is refillable. */
const CTX_WITH_COVER = {
  shifts: SHIFTS,
  users: [...CTX.users, employee('sam', 3)],
  availabilities: [...CTX.availabilities, availableFor('sam', { 'mon-am': 'available' })],
}

/** A published roster with mon-am pending for alex and tue-am confirmed for jo. */
function publishedRoster(): Roster {
  let roster = emptyRoster(WEEK_ID)
  roster = applyAllocation(roster, {
    assignments: [
      { slotId: 'mon-am', employeeId: 'alex', status: 'pending' },
      { slotId: 'tue-am', employeeId: 'jo', status: 'pending' },
    ],
    gaps: [],
  })
  roster = publish(roster, AT)
  return confirmAssignment(roster, 'tue-am', 'jo')
}

describe('emptyRoster', () => {
  it('is unpublished, unexplained and empty', () => {
    expect(emptyRoster(WEEK_ID)).toEqual({
      weekId: WEEK_ID,
      assignments: [],
      declines: [],
      publishedAt: null,
      explanation: null,
    })
  })
})

describe('pinnedFor', () => {
  it('returns [] before publish — a draft re-runs from scratch', () => {
    const roster = applyAllocation(emptyRoster(WEEK_ID), {
      assignments: [{ slotId: 'mon-am', employeeId: 'alex', status: 'pending' }],
      gaps: [],
    })
    expect(pinnedFor(roster)).toEqual([])
  })

  it('returns every assignment after publish — pending as well as confirmed', () => {
    const pinned = pinnedFor(publishedRoster())
    expect(pinned).toEqual([
      { slotId: 'mon-am', employeeId: 'alex', status: 'pending' },
      { slotId: 'tue-am', employeeId: 'jo', status: 'confirmed' },
    ])
  })
})

describe('applyAllocation', () => {
  it('replaces assignments wholesale', () => {
    const roster = applyAllocation(emptyRoster(WEEK_ID), {
      assignments: [{ slotId: 'mon-am', employeeId: 'alex', status: 'pending' }],
      gaps: [],
    })
    const replaced = applyAllocation(roster, {
      assignments: [{ slotId: 'tue-am', employeeId: 'jo', status: 'pending' }],
      gaps: [],
    })
    expect(replaced.assignments).toEqual([
      { slotId: 'tue-am', employeeId: 'jo', status: 'pending' },
    ])
  })

  it('preserves confirmed status on pinned rows through a re-run', () => {
    const roster = publishedRoster()
    const result = allocate({
      shifts: [{ slotId: 'mon-am', requiredHeadcount: 1 }, { slotId: 'tue-am', requiredHeadcount: 1 }],
      users: [employee('alex', 3), employee('jo', 3)],
      availabilities: [
        availableFor('alex', { 'mon-am': 'available' }),
        availableFor('jo', { 'tue-am': 'available' }),
      ],
      pinned: pinnedFor(roster),
      declines: roster.declines,
    })
    const rerun = applyAllocation(roster, result)
    expect(rerun.assignments).toContainEqual({
      slotId: 'tue-am',
      employeeId: 'jo',
      status: 'confirmed',
    })
  })

  it('clears the explanation', () => {
    const roster = setExplanation(emptyRoster(WEEK_ID), 'Alex covers Monday.')
    expect(applyAllocation(roster, { assignments: [], gaps: [] }).explanation).toBeNull()
  })
})

describe('publish', () => {
  it('stores the supplied timestamp', () => {
    expect(publish(emptyRoster(WEEK_ID), AT).publishedAt).toBe(AT)
  })

  it('is idempotent — a second publish keeps the first timestamp', () => {
    const once = publish(emptyRoster(WEEK_ID), AT)
    const twice = publish(once, '2099-01-01T00:00:00.000Z')
    expect(twice.publishedAt).toBe(AT)
    expect(twice).toEqual(once)
  })
})

describe('confirmAssignment', () => {
  it('marks only the matching assignment confirmed', () => {
    const roster = confirmAssignment(publishedRoster(), 'mon-am', 'alex')
    expect(roster.assignments).toEqual([
      { slotId: 'mon-am', employeeId: 'alex', status: 'confirmed' },
      { slotId: 'tue-am', employeeId: 'jo', status: 'confirmed' },
    ])
  })

  it('preserves the explanation — confirming changes nobody’s shift', () => {
    const roster = setExplanation(publishedRoster(), 'Alex and Jo cover the start of the week.')
    expect(confirmAssignment(roster, 'mon-am', 'alex').explanation).toBe(
      'Alex and Jo cover the start of the week.',
    )
  })
})

describe('declineAssignment', () => {
  it('removes a pending assignment and records the decline', () => {
    const roster = declineAssignment(publishedRoster(), 'mon-am', 'alex', CTX, 'got a class')
    expect(roster.assignments).toEqual([
      { slotId: 'tue-am', employeeId: 'jo', status: 'confirmed' },
    ])
    expect(roster.declines).toEqual([
      { slotId: 'mon-am', employeeId: 'alex', note: 'got a class' },
    ])
  })

  it('removes a confirmed assignment too, and records it', () => {
    const roster = declineAssignment(publishedRoster(), 'tue-am', 'jo', CTX)
    expect(roster.assignments).toEqual([
      { slotId: 'mon-am', employeeId: 'alex', status: 'pending' },
    ])
    expect(roster.declines).toEqual([{ slotId: 'tue-am', employeeId: 'jo' }])
  })

  it('clears the explanation', () => {
    const roster = setExplanation(publishedRoster(), 'Alex and Jo cover the start of the week.')
    expect(declineAssignment(roster, 'mon-am', 'alex', CTX).explanation).toBeNull()
  })

  it('does not accumulate duplicate declines for the same pair', () => {
    let roster = declineAssignment(publishedRoster(), 'mon-am', 'alex', CTX, 'first')
    roster = declineAssignment(roster, 'mon-am', 'alex', CTX, 'second')
    expect(roster.declines).toEqual([{ slotId: 'mon-am', employeeId: 'alex', note: 'second' }])
  })
})

describe('declineAssignment — the refill', () => {
  const users = CTX_WITH_COVER.users
  const availabilities = CTX_WITH_COVER.availabilities

  it('fills the reopened slot straight away from whoever else is free', () => {
    const roster = declineAssignment(publishedRoster(), 'mon-am', 'alex', CTX_WITH_COVER, 'sorry')
    expect(roster.assignments).toContainEqual({
      slotId: 'mon-am',
      employeeId: 'sam',
      status: 'pending',
    })
    expect(rosterState(roster, SHIFTS, users, availabilities)).toBe('awaiting')
  })

  it('never re-offers the slot to the person who just declined it', () => {
    const roster = declineAssignment(publishedRoster(), 'mon-am', 'alex', CTX_WITH_COVER)
    expect(roster.assignments.some((a) => a.employeeId === 'alex')).toBe(false)
  })

  it('the refilled slot goes out as pending — the new person still has to accept', () => {
    const roster = declineAssignment(publishedRoster(), 'mon-am', 'alex', CTX_WITH_COVER)
    const filled = roster.assignments.find((a) => a.slotId === 'mon-am')
    expect(filled?.status).toBe('pending')
  })

  it('moves nobody else — confirmed rows survive the refill untouched', () => {
    const roster = declineAssignment(publishedRoster(), 'mon-am', 'alex', CTX_WITH_COVER)
    expect(roster.assignments).toContainEqual({
      slotId: 'tue-am',
      employeeId: 'jo',
      status: 'confirmed',
    })
  })

  it('leaves the slot short when nobody else can cover it', () => {
    const roster = declineAssignment(publishedRoster(), 'mon-am', 'alex', CTX)
    expect(roster.assignments.some((a) => a.slotId === 'mon-am')).toBe(false)
    expect(rosterState(roster, SHIFTS, CTX.users, CTX.availabilities)).toBe('short')
  })

  it('does not re-allocate a draft — before publish there is nothing to refill around', () => {
    let roster = applyAllocation(emptyRoster(WEEK_ID), {
      assignments: [{ slotId: 'mon-am', employeeId: 'alex', status: 'pending' }],
      gaps: [],
    })
    roster = declineAssignment(roster, 'mon-am', 'alex', CTX_WITH_COVER)
    expect(roster.assignments).toEqual([])
  })

  it('fills any other outstanding gap it can reach, not only the reopened slot', () => {
    // wed-pm was never covered and sam is free for it. A decline is a refill of the
    // whole board: it can only ever add, because every existing row is pinned.
    const ctx: AllocationContext = {
      shifts: [...SHIFTS, { slotId: 'wed-pm', requiredHeadcount: 1 }],
      users: CTX_WITH_COVER.users,
      availabilities: [
        availableFor('alex', { 'mon-am': 'available' }),
        availableFor('jo', { 'tue-am': 'available' }),
        availableFor('sam', { 'mon-am': 'available', 'wed-pm': 'available' }),
      ],
    }
    const roster = declineAssignment(publishedRoster(), 'mon-am', 'alex', ctx)
    expect(roster.assignments).toContainEqual({
      slotId: 'wed-pm',
      employeeId: 'sam',
      status: 'pending',
    })
  })

  it('walks down the candidate list as each person declines in turn', () => {
    let roster = declineAssignment(publishedRoster(), 'mon-am', 'alex', CTX_WITH_COVER)
    expect(roster.assignments).toContainEqual({
      slotId: 'mon-am',
      employeeId: 'sam',
      status: 'pending',
    })
    roster = declineAssignment(roster, 'mon-am', 'sam', CTX_WITH_COVER)
    expect(roster.assignments.some((a) => a.slotId === 'mon-am')).toBe(false)
    expect(roster.declines).toHaveLength(2)
  })
})

describe('assignmentsVisibleTo', () => {
  it('returns [] before publish — the draft is private', () => {
    const roster = applyAllocation(emptyRoster(WEEK_ID), {
      assignments: [{ slotId: 'mon-am', employeeId: 'alex', status: 'pending' }],
      gaps: [],
    })
    expect(assignmentsVisibleTo(roster, 'alex')).toEqual([])
  })

  it('returns only that employee’s rows after publish', () => {
    expect(assignmentsVisibleTo(publishedRoster(), 'alex')).toEqual([
      { slotId: 'mon-am', employeeId: 'alex', status: 'pending' },
    ])
    expect(assignmentsVisibleTo(publishedRoster(), 'sam')).toEqual([])
  })
})

describe('rosterState', () => {
  const shifts: Shift[] = [
    { slotId: 'mon-am', requiredHeadcount: 1 },
    { slotId: 'tue-am', requiredHeadcount: 1 },
  ]
  const users = [employee('alex', 3), employee('jo', 3)]
  const availabilities = [
    availableFor('alex', { 'mon-am': 'available' }),
    availableFor('jo', { 'tue-am': 'available' }),
  ]

  it("is 'draft' before publish, whatever the coverage", () => {
    const roster = applyAllocation(emptyRoster(WEEK_ID), {
      assignments: [{ slotId: 'mon-am', employeeId: 'alex', status: 'pending' }],
      gaps: [],
    })
    expect(rosterState(roster, shifts, users, availabilities)).toBe('draft')
  })

  it("is 'awaiting' when published and fully covered but not all confirmed", () => {
    expect(rosterState(publishedRoster(), shifts, users, availabilities)).toBe('awaiting')
  })

  it("is 'confirmed' when published, fully covered and all confirmed", () => {
    const roster = confirmAssignment(publishedRoster(), 'mon-am', 'alex')
    expect(rosterState(roster, shifts, users, availabilities)).toBe('confirmed')
  })

  it("is 'short' when a shift is uncovered", () => {
    const roster = declineAssignment(publishedRoster(), 'mon-am', 'alex', CTX)
    expect(rosterState(roster, shifts, users, availabilities)).toBe('short')
  })

  it("'short' outranks 'awaiting' — an unfilled shift is the more urgent fact", () => {
    // mon-am is uncovered while tue-am is still pending, so both conditions hold
    let roster = applyAllocation(emptyRoster(WEEK_ID), {
      assignments: [{ slotId: 'tue-am', employeeId: 'jo', status: 'pending' }],
      gaps: [],
    })
    roster = publish(roster, AT)
    expect(roster.assignments.some((a) => a.status === 'pending')).toBe(true)
    expect(rosterState(roster, shifts, users, availabilities)).toBe('short')
  })

  it("a decline moves 'confirmed' straight to 'short' with no transition code", () => {
    let roster = confirmAssignment(publishedRoster(), 'mon-am', 'alex')
    expect(rosterState(roster, shifts, users, availabilities)).toBe('confirmed')
    roster = declineAssignment(roster, 'tue-am', 'jo', CTX, 'availability changed')
    expect(rosterState(roster, shifts, users, availabilities)).toBe('short')
  })
})

describe('immutability', () => {
  it('never mutates the roster passed in', () => {
    const before = publishedRoster()
    const snapshot = JSON.stringify(before)
    declineAssignment(before, 'mon-am', 'alex', CTX_WITH_COVER, 'nope')
    confirmAssignment(before, 'mon-am', 'alex')
    publish(before, '2099-01-01T00:00:00.000Z')
    setExplanation(before, 'something else')
    applyAllocation(before, { assignments: [], gaps: [] })
    expect(JSON.stringify(before)).toBe(snapshot)
  })

  it('pinnedFor hands back copies, not references into the roster', () => {
    const roster = publishedRoster()
    const pinned = pinnedFor(roster)
    pinned[0].status = 'confirmed'
    expect(roster.assignments[0].status).toBe('pending')
  })
})
