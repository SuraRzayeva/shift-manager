import { AMENDED_NOTE, amendAvailability } from '../src/domain/amend'
import { applyManualEdit, emptyAvailability } from '../src/domain/availability'
import { applyAllocation, emptyRoster, publish } from '../src/domain/roster'
import type { AllocationContext } from '../src/domain/allocate'
import type { Availability, Roster, Shift, SlotId, SlotPref, User } from '../src/domain/types'
import { WEEK_ID } from '../src/domain/week'

const AT = '2026-07-28T09:00:00.000Z'

const SHIFTS: Shift[] = [
  { slotId: 'wed-pm', requiredHeadcount: 1 },
  { slotId: 'sat-am', requiredHeadcount: 1 },
  { slotId: 'sun-am', requiredHeadcount: 1 },
]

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

/** alex only — so nothing an amendment reopens can be refilled. */
const CTX: AllocationContext = {
  shifts: SHIFTS,
  users: [employee('alex', 3)],
  availabilities: [
    availableFor('alex', { 'sat-am': 'available', 'sun-am': 'available', 'wed-pm': 'available' }),
  ],
}

/** As CTX, but jo can cover sat-am too. */
const CTX_WITH_COVER: AllocationContext = {
  shifts: SHIFTS,
  users: [...CTX.users, employee('jo', 3)],
  availabilities: [...CTX.availabilities, availableFor('jo', { 'sat-am': 'available' })],
}

/** alex: sat-am pending, sun-am confirmed. Both slots marked available. */
function scenario(): { availability: Availability; roster: Roster } {
  let availability = emptyAvailability('alex', WEEK_ID)
  availability = applyManualEdit(availability, 'sat-am', 'available')
  availability = applyManualEdit(availability, 'sun-am', 'available')
  availability = applyManualEdit(availability, 'wed-pm', 'available')

  let roster = applyAllocation(emptyRoster(WEEK_ID), {
    assignments: [
      { slotId: 'sat-am', employeeId: 'alex', status: 'pending' },
      { slotId: 'sun-am', employeeId: 'alex', status: 'confirmed' },
    ],
    gaps: [],
  })
  roster = publish(roster, AT)

  return { availability, roster }
}

describe('amendAvailability', () => {
  it('refuses an edit to a confirmed slot and changes nothing', () => {
    const { availability, roster } = scenario()
    const result = amendAvailability(availability, roster, 'sun-am', 'unavailable', CTX)

    expect(result.refused).toBe(true)
    expect(result.availability).toBe(availability)
    expect(result.roster).toBe(roster)
    expect(result.availability.slots['sun-am']).toBe('available')
  })

  it('refuses even a harmless-looking change to a confirmed slot', () => {
    const { availability, roster } = scenario()
    const result = amendAvailability(availability, roster, 'sun-am', 'preferred', CTX)
    expect(result.refused).toBe(true)
    expect(result.availability.slots['sun-am']).toBe('available')
  })

  it('auto-declines a pending assignment when the employee goes unavailable', () => {
    const { availability, roster } = scenario()
    const result = amendAvailability(availability, roster, 'sat-am', 'unavailable', CTX)

    expect(result.refused).toBe(false)
    expect(result.availability.slots['sat-am']).toBe('unavailable')
    expect(result.roster.assignments.some((a) => a.slotId === 'sat-am')).toBe(false)
    expect(result.roster.assignments).toContainEqual({
      slotId: 'sun-am',
      employeeId: 'alex',
      status: 'confirmed',
    })
    expect(result.roster.declines).toEqual([
      { slotId: 'sat-am', employeeId: 'alex', note: AMENDED_NOTE },
    ])
  })

  it('does not decline a pending assignment when the employee is still free', () => {
    const { availability, roster } = scenario()
    const result = amendAvailability(availability, roster, 'sat-am', 'preferred', CTX)

    expect(result.refused).toBe(false)
    expect(result.availability.slots['sat-am']).toBe('preferred')
    expect(result.roster.assignments).toHaveLength(2)
    expect(result.roster.declines).toEqual([])
  })

  it('passes an unrelated slot straight through as a plain edit', () => {
    const { availability, roster } = scenario()
    const result = amendAvailability(availability, roster, 'wed-pm', 'unavailable', CTX)

    expect(result.refused).toBe(false)
    expect(result.availability.slots['wed-pm']).toBe('unavailable')
    expect(result.roster).toBe(roster)
    expect(result.roster.declines).toEqual([])
  })

  it('edits a slot with no assignment at all', () => {
    const { availability, roster } = scenario()
    const result = amendAvailability(availability, roster, 'fri-pm', 'available', CTX)

    expect(result.refused).toBe(false)
    expect(result.availability.slots['fri-pm']).toBe('available')
    expect(result.roster.declines).toEqual([])
  })

  it('only looks at the amending employee’s own assignments', () => {
    const { availability } = scenario()
    let roster = applyAllocation(emptyRoster(WEEK_ID), {
      assignments: [{ slotId: 'sat-am', employeeId: 'jo', status: 'confirmed' }],
      gaps: [],
    })
    roster = publish(roster, AT)

    const result = amendAvailability(availability, roster, 'sat-am', 'unavailable', CTX)
    expect(result.refused).toBe(false)
    expect(result.roster.assignments).toHaveLength(1)
    expect(result.roster.declines).toEqual([])
  })
})

describe('amendAvailability — the refill', () => {
  it('hands the reopened slot to someone else who can cover it', () => {
    const { availability, roster } = scenario()
    const result = amendAvailability(availability, roster, 'sat-am', 'unavailable', CTX_WITH_COVER)

    expect(result.availability.slots['sat-am']).toBe('unavailable')
    expect(result.roster.assignments).toContainEqual({
      slotId: 'sat-am',
      employeeId: 'jo',
      status: 'pending',
    })
    expect(result.roster.declines).toEqual([
      { slotId: 'sat-am', employeeId: 'alex', note: AMENDED_NOTE },
    ])
  })

  it('does not put the amending employee back on the slot they just ruled out', () => {
    const { availability, roster } = scenario()
    const result = amendAvailability(availability, roster, 'sat-am', 'unavailable', CTX_WITH_COVER)
    const satAm = result.roster.assignments.filter((a) => a.slotId === 'sat-am')
    expect(satAm.every((a) => a.employeeId !== 'alex')).toBe(true)
  })

  it('refills from the amended availability, not the stale copy in the context', () => {
    // ctx still holds alex as available for sat-am *and* sun-am. The amendment marks
    // wed-pm unavailable; the refill must not read alex's pre-amendment answer.
    const { availability, roster } = scenario()
    const staleCtx: AllocationContext = {
      ...CTX_WITH_COVER,
      shifts: [...SHIFTS, { slotId: 'wed-pm', requiredHeadcount: 1 }],
    }
    const result = amendAvailability(availability, roster, 'sat-am', 'unavailable', staleCtx)
    expect(result.roster.assignments.some((a) => a.slotId === 'sat-am' && a.employeeId === 'jo')).toBe(
      true,
    )
  })
})
