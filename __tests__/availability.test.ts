import {
  applyManualEdit,
  emptyAvailability,
  mergeAvailability,
  submissionStatus,
} from '../src/domain/availability'
import type { User } from '../src/domain/types'
import { SLOT_IDS, WEEK_ID } from '../src/domain/week'

const users: User[] = [
  { id: 'mgr', name: 'Ravi', role: 'manager', contractShifts: 0 },
  { id: 'alex', name: 'Alex', role: 'employee', contractShifts: 5 },
  { id: 'jo', name: 'Jo', role: 'employee', contractShifts: 4 },
  { id: 'sam', name: 'Sam', role: 'employee', contractShifts: 3 },
]

describe('emptyAvailability', () => {
  it('starts every slot unavailable with no raw text', () => {
    const availability = emptyAvailability('alex', WEEK_ID)
    expect(availability.employeeId).toBe('alex')
    expect(availability.weekId).toBe(WEEK_ID)
    expect(availability.rawText).toEqual([])
    expect(Object.values(availability.slots)).toEqual(Array(14).fill('unavailable'))
  })
})

describe('mergeAvailability', () => {
  it('overwrites mentioned slots and leaves the rest at their prior value', () => {
    const prior = applyManualEdit(
      applyManualEdit(emptyAvailability('alex', WEEK_ID), 'mon-am', 'available'),
      'tue-am',
      'preferred',
    )

    const merged = mergeAvailability(prior, { 'mon-am': 'unavailable' }, 'not Monday after all')

    expect(merged.slots['mon-am']).toBe('unavailable')
    expect(merged.slots['tue-am']).toBe('preferred') // untouched by the patch
    expect(merged.slots['wed-pm']).toBe('unavailable')
  })

  it('appends raw text, newest last', () => {
    const first = mergeAvailability(emptyAvailability('alex', WEEK_ID), {}, 'any weekend')
    const second = mergeAvailability(first, {}, 'actually not Saturday')
    expect(second.rawText).toEqual(['any weekend', 'actually not Saturday'])
  })

  it('does not mutate the prior availability', () => {
    const prior = emptyAvailability('alex', WEEK_ID)
    mergeAvailability(prior, { 'sun-pm': 'preferred' }, 'Sunday evening')
    expect(prior.slots['sun-pm']).toBe('unavailable')
    expect(prior.rawText).toEqual([])
  })

  it('keeps all 14 keys after a sparse merge', () => {
    const merged = mergeAvailability(
      emptyAvailability('alex', WEEK_ID),
      { 'fri-pm': 'available' },
      'Friday evening',
    )
    expect(Object.keys(merged.slots).sort()).toEqual([...SLOT_IDS].sort())
  })
})

describe('applyManualEdit', () => {
  it('changes one slot and nothing else', () => {
    const before = emptyAvailability('jo', WEEK_ID)
    const after = applyManualEdit(before, 'wed-pm', 'preferred')
    expect(after.slots['wed-pm']).toBe('preferred')
    expect(before.slots['wed-pm']).toBe('unavailable')
    expect(after.rawText).toEqual([])
  })

  it('can cycle a slot through all three states', () => {
    let a = emptyAvailability('jo', WEEK_ID)
    a = applyManualEdit(a, 'sat-am', 'available')
    expect(a.slots['sat-am']).toBe('available')
    a = applyManualEdit(a, 'sat-am', 'preferred')
    expect(a.slots['sat-am']).toBe('preferred')
    a = applyManualEdit(a, 'sat-am', 'unavailable')
    expect(a.slots['sat-am']).toBe('unavailable')
  })
})

describe('submissionStatus', () => {
  it('ignores the manager in both the total and the missing list', () => {
    expect(submissionStatus(users, [])).toEqual({
      submitted: 0,
      total: 3,
      missing: ['alex', 'jo', 'sam'],
    })
  })

  it('counts submissions and names who is outstanding', () => {
    const availabilities = [emptyAvailability('alex', WEEK_ID), emptyAvailability('sam', WEEK_ID)]
    expect(submissionStatus(users, availabilities)).toEqual({
      submitted: 2,
      total: 3,
      missing: ['jo'],
    })
  })

  it('does not count a stray manager availability as a submission', () => {
    const availabilities = [emptyAvailability('mgr', WEEK_ID)]
    expect(submissionStatus(users, availabilities)).toEqual({
      submitted: 0,
      total: 3,
      missing: ['alex', 'jo', 'sam'],
    })
  })
})
