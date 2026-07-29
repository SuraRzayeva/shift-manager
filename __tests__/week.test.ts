import {
  DEADLINE_LABEL,
  SLOT_IDS,
  WEEK_ID,
  WEEK_LABEL,
  emptySlots,
  slotDayLabel,
  slotLabel,
  slotPartLabel,
  slotsByDay,
} from '../src/domain/week'

describe('WEEK_ID and DEADLINE_LABEL', () => {
  it('are fixed constants, not derived from a clock', () => {
    expect(WEEK_ID).toBe('2026-W31')
    expect(DEADLINE_LABEL).toBe('closes Fri 18:00')
    expect(WEEK_LABEL).toBe('Week 31')
  })
})

describe('slotDayLabel and slotPartLabel', () => {
  it('split a slot into its day and its session', () => {
    expect(slotDayLabel('mon-am')).toBe('Mon')
    expect(slotPartLabel('mon-am')).toBe('Morning')
    expect(slotDayLabel('sun-pm')).toBe('Sun')
    expect(slotPartLabel('sun-pm')).toBe('Evening')
  })

  it('together they reproduce slotLabel for every slot', () => {
    for (const slotId of SLOT_IDS) {
      const rebuilt = `${slotDayLabel(slotId)} ${slotPartLabel(slotId).toLowerCase()}`
      expect(rebuilt).toBe(slotLabel(slotId))
    }
  })

  it('uses exactly seven distinct day labels and two session labels', () => {
    expect(new Set(SLOT_IDS.map(slotDayLabel)).size).toBe(7)
    expect(new Set(SLOT_IDS.map(slotPartLabel)).size).toBe(2)
  })
})

describe('slotsByDay', () => {
  it('is seven days of two slots, in SLOT_IDS order', () => {
    const days = slotsByDay()
    expect(days).toHaveLength(7)
    expect(days.flatMap((d) => d.slots)).toEqual([...SLOT_IDS])
  })

  it('labels each day and covers every slot exactly once', () => {
    const days = slotsByDay()
    expect(days.map((d) => d.label)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])
    expect(new Set(days.flatMap((d) => d.slots)).size).toBe(14)
  })
})

describe('SLOT_IDS', () => {
  it('holds exactly 14 slots', () => {
    expect(SLOT_IDS).toHaveLength(14)
  })

  it('is in fixed day-major order, mon-am … sun-pm', () => {
    expect([...SLOT_IDS]).toEqual([
      'mon-am',
      'mon-pm',
      'tue-am',
      'tue-pm',
      'wed-am',
      'wed-pm',
      'thu-am',
      'thu-pm',
      'fri-am',
      'fri-pm',
      'sat-am',
      'sat-pm',
      'sun-am',
      'sun-pm',
    ])
  })

  it('has no duplicates', () => {
    expect(new Set(SLOT_IDS).size).toBe(14)
  })
})

describe('slotLabel', () => {
  it('labels a morning and an evening slot', () => {
    expect(slotLabel('mon-am')).toBe('Mon morning')
    expect(slotLabel('sun-pm')).toBe('Sun evening')
  })

  it('gives every slot a distinct label', () => {
    const labels = SLOT_IDS.map(slotLabel)
    expect(new Set(labels).size).toBe(14)
  })

  it('never leaves a raw slot id in the label', () => {
    for (const label of SLOT_IDS.map(slotLabel)) {
      expect(label).not.toContain('-')
      expect(label).not.toContain('undefined')
    }
  })
})

describe('emptySlots', () => {
  it('has all 14 keys', () => {
    expect(Object.keys(emptySlots()).sort()).toEqual([...SLOT_IDS].sort())
  })

  it("defaults every slot to 'unavailable' — silence is never consent", () => {
    expect(Object.values(emptySlots())).toEqual(Array(14).fill('unavailable'))
  })

  it('returns a fresh object each call, so callers cannot share state', () => {
    const first = emptySlots()
    first['mon-am'] = 'preferred'
    expect(emptySlots()['mon-am']).toBe('unavailable')
  })
})
