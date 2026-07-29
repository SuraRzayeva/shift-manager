import {
  allocate,
  compareCandidates,
  computeGaps,
  orderSlotsByScarcity,
} from '../src/domain/allocate'
import { applyManualEdit, emptyAvailability } from '../src/domain/availability'
import type {
  Assignment,
  Availability,
  Shift,
  SlotId,
  SlotPref,
  User,
} from '../src/domain/types'
import { WEEK_ID } from '../src/domain/week'

const MANAGER: User = { id: 'mgr', name: 'Ravi', role: 'manager', contractShifts: 0 }

function employee(id: string, contractShifts: number): User {
  return { id, name: id, role: 'employee', contractShifts }
}

/** An availability with the listed slots set and everything else unavailable. */
function availableFor(
  employeeId: string,
  prefs: Partial<Record<SlotId, SlotPref>>,
): Availability {
  let a = emptyAvailability(employeeId, WEEK_ID)
  for (const [slotId, pref] of Object.entries(prefs)) {
    a = applyManualEdit(a, slotId as SlotId, pref as SlotPref)
  }
  return a
}

function shift(slotId: SlotId, requiredHeadcount = 1): Shift {
  return { slotId, requiredHeadcount }
}

function rows(assignments: Assignment[]): string[] {
  return assignments.map((a) => `${a.slotId}:${a.employeeId}:${a.status}`)
}

describe('compareCandidates', () => {
  const alex = employee('alex', 4)
  const jo = employee('jo', 4)

  it('puts preferred ahead of available', () => {
    const a = { employee: jo, pref: 'preferred' as SlotPref, assignedCount: 3 }
    const b = { employee: alex, pref: 'available' as SlotPref, assignedCount: 0 }
    expect(compareCandidates(a, b)).toBeLessThan(0)
  })

  it('breaks a pref tie on the lower contract ratio, not the lower raw count', () => {
    const heavy = { employee: employee('heavy', 2), pref: 'available' as SlotPref, assignedCount: 1 }
    const light = { employee: employee('light', 8), pref: 'available' as SlotPref, assignedCount: 2 }
    // 1/2 = 0.5 against 2/8 = 0.25 — the higher raw count wins on ratio
    expect(compareCandidates(light, heavy)).toBeLessThan(0)
  })

  it('breaks a full tie on employeeId, lexicographically', () => {
    const a = { employee: alex, pref: 'available' as SlotPref, assignedCount: 1 }
    const b = { employee: jo, pref: 'available' as SlotPref, assignedCount: 1 }
    expect(compareCandidates(a, b)).toBeLessThan(0)
    expect(compareCandidates(b, a)).toBeGreaterThan(0)
    expect(compareCandidates(a, a)).toBe(0)
  })
})

describe('orderSlotsByScarcity', () => {
  it('puts the slot with fewest candidates first', () => {
    const users = [employee('alex', 5), employee('jo', 5)]
    const availabilities = [
      availableFor('alex', { 'mon-am': 'available', 'tue-am': 'available' }),
      availableFor('jo', { 'tue-am': 'available' }),
    ]
    const order = orderSlotsByScarcity(
      [shift('tue-am'), shift('mon-am')],
      users,
      availabilities,
      [],
    )
    expect(order).toEqual(['mon-am', 'tue-am'])
  })

  it('breaks a scarcity tie on SLOT_IDS order', () => {
    const users = [employee('alex', 5)]
    const availabilities = [availableFor('alex', { 'mon-am': 'available', 'sun-pm': 'available' })]
    const order = orderSlotsByScarcity(
      [shift('sun-pm'), shift('mon-am')],
      users,
      availabilities,
      [],
    )
    expect(order).toEqual(['mon-am', 'sun-pm'])
  })

  it('counts a declined pair as ineligible, matching the fill step', () => {
    const users = [employee('alex', 5), employee('jo', 5)]
    const availabilities = [
      availableFor('alex', { 'mon-am': 'available', 'tue-am': 'available' }),
      availableFor('jo', { 'mon-am': 'available', 'tue-am': 'available' }),
    ]
    const order = orderSlotsByScarcity([shift('tue-am'), shift('mon-am')], users, availabilities, [
      { slotId: 'tue-am', employeeId: 'alex' },
      { slotId: 'tue-am', employeeId: 'jo' },
    ])
    expect(order).toEqual(['tue-am', 'mon-am'])
  })
})

describe('allocate', () => {
  it('is deterministic — same input twice gives a deep-equal result', () => {
    const input = {
      shifts: [shift('mon-am'), shift('tue-am', 2)],
      users: [MANAGER, employee('alex', 3), employee('jo', 3), employee('sam', 3)],
      availabilities: [
        availableFor('alex', { 'mon-am': 'available', 'tue-am': 'available' }),
        availableFor('jo', { 'mon-am': 'preferred', 'tue-am': 'available' }),
        availableFor('sam', { 'tue-am': 'available' }),
      ],
      pinned: [],
      declines: [],
    }
    expect(allocate(input)).toEqual(allocate(input))
  })

  it('never assigns the manager, even with the manager marked available', () => {
    const result = allocate({
      shifts: [shift('mon-am')],
      users: [MANAGER],
      availabilities: [availableFor('mgr', { 'mon-am': 'preferred' })],
      pinned: [],
      declines: [],
    })
    expect(result.assignments).toEqual([])
    expect(result.gaps).toHaveLength(1)
  })

  it('prefers a preferred candidate over an available one', () => {
    const result = allocate({
      shifts: [shift('mon-am')],
      users: [employee('alex', 3), employee('jo', 3)],
      availabilities: [
        availableFor('alex', { 'mon-am': 'available' }),
        availableFor('jo', { 'mon-am': 'preferred' }),
      ],
      pinned: [],
      declines: [],
    })
    expect(rows(result.assignments)).toEqual(['mon-am:jo:pending'])
  })

  it('respects contract shifts as a hard cap', () => {
    const result = allocate({
      shifts: [shift('mon-am'), shift('mon-pm'), shift('tue-am')],
      users: [employee('alex', 2)],
      availabilities: [
        availableFor('alex', { 'mon-am': 'available', 'mon-pm': 'available', 'tue-am': 'available' }),
      ],
      pinned: [],
      declines: [],
    })
    expect(result.assignments).toHaveLength(2)
    expect(result.gaps).toHaveLength(1)
  })

  it('fills a headcount-2 shift partially when only one person is free', () => {
    const result = allocate({
      shifts: [shift('mon-am', 2)],
      users: [employee('alex', 3), employee('jo', 3)],
      availabilities: [
        availableFor('alex', { 'mon-am': 'available' }),
        availableFor('jo', {}),
      ],
      pinned: [],
      declines: [],
    })
    expect(rows(result.assignments)).toEqual(['mon-am:alex:pending'])
    expect(result.gaps).toEqual([
      { slotId: 'mon-am', shortfall: 1, reason: 'no-one-available', nearMisses: ['jo'] },
    ])
  })

  it('never assigns the same employee twice to one slot', () => {
    const result = allocate({
      shifts: [shift('mon-am', 2)],
      users: [employee('alex', 5)],
      availabilities: [availableFor('alex', { 'mon-am': 'available' })],
      pinned: [],
      declines: [],
    })
    expect(result.assignments).toHaveLength(1)
  })

  it('leaves pinned assignments exactly where they are, keeping confirmed status', () => {
    const pinned: Assignment[] = [{ slotId: 'mon-am', employeeId: 'sam', status: 'confirmed' }]
    const result = allocate({
      shifts: [shift('mon-am'), shift('tue-am')],
      users: [employee('alex', 5), employee('sam', 5)],
      availabilities: [
        // alex is a better candidate for mon-am, but it is already pinned to sam
        availableFor('alex', { 'mon-am': 'preferred', 'tue-am': 'available' }),
        availableFor('sam', { 'mon-am': 'available' }),
      ],
      pinned,
      declines: [],
    })
    expect(rows(result.assignments)).toContain('mon-am:sam:confirmed')
    expect(rows(result.assignments)).toContain('tue-am:alex:pending')
  })

  it('excludes a declined (employee, slot) pair', () => {
    const result = allocate({
      shifts: [shift('mon-am')],
      users: [employee('alex', 5)],
      availabilities: [availableFor('alex', { 'mon-am': 'preferred' })],
      pinned: [],
      declines: [{ slotId: 'mon-am', employeeId: 'alex', note: 'sorry' }],
    })
    expect(result.assignments).toEqual([])
    expect(result.gaps[0].reason).toBe('all-declined')
  })

  it('with zero submissions returns every shift as a gap with no near misses', () => {
    const result = allocate({
      shifts: [shift('mon-am'), shift('tue-pm', 2)],
      users: [employee('alex', 5), employee('jo', 5)],
      availabilities: [],
      pinned: [],
      declines: [],
    })
    expect(result.assignments).toEqual([])
    expect(result.gaps).toEqual([
      { slotId: 'mon-am', shortfall: 1, reason: 'no-one-available', nearMisses: [] },
      { slotId: 'tue-pm', shortfall: 2, reason: 'no-one-available', nearMisses: [] },
    ])
  })
})

describe('computeGaps — each reason is reachable', () => {
  const base = {
    shifts: [shift('mon-am')],
    users: [employee('alex', 2), employee('jo', 2)],
    assignments: [] as Assignment[],
    declines: [],
  }

  it("'no-one-available', with everyone who ruled it out as a near miss", () => {
    const gaps = computeGaps({
      ...base,
      availabilities: [availableFor('alex', {}), availableFor('jo', {})],
    })
    expect(gaps).toEqual([
      { slotId: 'mon-am', shortfall: 1, reason: 'no-one-available', nearMisses: ['alex', 'jo'] },
    ])
  })

  it("'all-declined', with everyone who declined as a near miss", () => {
    const gaps = computeGaps({
      ...base,
      availabilities: [
        availableFor('alex', { 'mon-am': 'available' }),
        availableFor('jo', { 'mon-am': 'preferred' }),
      ],
      declines: [
        { slotId: 'mon-am', employeeId: 'alex' },
        { slotId: 'mon-am', employeeId: 'jo' },
      ],
    })
    expect(gaps).toEqual([
      { slotId: 'mon-am', shortfall: 1, reason: 'all-declined', nearMisses: ['alex', 'jo'] },
    ])
  })

  it("'all-at-contract-limit', with those at limit as near misses", () => {
    const gaps = computeGaps({
      shifts: [shift('sun-am')],
      users: [employee('alex', 1)],
      availabilities: [availableFor('alex', { 'sun-am': 'available', 'mon-am': 'available' })],
      assignments: [{ slotId: 'mon-am', employeeId: 'alex', status: 'confirmed' }],
      declines: [],
    })
    expect(gaps).toEqual([
      { slotId: 'sun-am', shortfall: 1, reason: 'all-at-contract-limit', nearMisses: ['alex'] },
    ])
  })

  it("'not-yet-allocated' when the slot is still fillable — a decline before Re-run", () => {
    const gaps = computeGaps({
      shifts: [shift('mon-am')],
      users: [employee('alex', 3), employee('jo', 3)],
      availabilities: [
        availableFor('alex', { 'mon-am': 'available' }),
        availableFor('jo', { 'mon-am': 'available' }),
      ],
      assignments: [],
      declines: [{ slotId: 'mon-am', employeeId: 'alex', note: 'availability changed' }],
    })
    expect(gaps).toEqual([
      { slotId: 'mon-am', shortfall: 1, reason: 'not-yet-allocated', nearMisses: ['jo'] },
    ])
  })
})

describe('computeGaps — general behaviour', () => {
  it('reports no gap for a fully covered shift', () => {
    const gaps = computeGaps({
      shifts: [shift('mon-am', 2)],
      users: [employee('alex', 5), employee('jo', 5)],
      availabilities: [
        availableFor('alex', { 'mon-am': 'available' }),
        availableFor('jo', { 'mon-am': 'available' }),
      ],
      assignments: [
        { slotId: 'mon-am', employeeId: 'alex', status: 'pending' },
        { slotId: 'mon-am', employeeId: 'jo', status: 'confirmed' },
      ],
      declines: [],
    })
    expect(gaps).toEqual([])
  })

  it('reports shortfall as required minus filled', () => {
    const gaps = computeGaps({
      shifts: [shift('mon-am', 3)],
      users: [employee('alex', 5)],
      availabilities: [availableFor('alex', { 'mon-am': 'available' })],
      assignments: [{ slotId: 'mon-am', employeeId: 'alex', status: 'pending' }],
      declines: [],
    })
    expect(gaps[0].shortfall).toBe(2)
  })

  it('does not treat someone who never submitted as a near miss', () => {
    const gaps = computeGaps({
      shifts: [shift('mon-am')],
      users: [employee('alex', 2), employee('jo', 2)],
      availabilities: [availableFor('alex', {})], // jo never submitted
      assignments: [],
      declines: [],
    })
    expect(gaps[0].nearMisses).toEqual(['alex'])
  })

  it('returns gaps in SLOT_IDS order regardless of shift order', () => {
    const gaps = computeGaps({
      shifts: [shift('sun-pm'), shift('mon-am')],
      users: [employee('alex', 2)],
      availabilities: [],
      assignments: [],
      declines: [],
    })
    expect(gaps.map((g) => g.slotId)).toEqual(['mon-am', 'sun-pm'])
  })
})
