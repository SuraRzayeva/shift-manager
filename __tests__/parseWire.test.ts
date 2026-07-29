import { parseWireResponse } from '../src/domain/parseWire'
import type { SlotId, WireSlotPref } from '../src/domain/types'
import { SLOT_IDS } from '../src/domain/week'

/** A dense 14-key wire object, with overrides applied. */
function dense(
  overrides: Partial<Record<SlotId, WireSlotPref>> = {},
  fill: WireSlotPref = 'unmentioned',
): { slots: Record<string, WireSlotPref> } {
  const slots: Record<string, WireSlotPref> = {}
  for (const slotId of SLOT_IDS) slots[slotId] = overrides[slotId] ?? fill
  return { slots }
}

describe('parseWireResponse — valid input', () => {
  it('accepts a dense patch and keeps all three stored values', () => {
    const result = parseWireResponse(
      dense({ 'mon-am': 'available', 'tue-pm': 'preferred', 'wed-am': 'unavailable' }),
    )
    expect(result).toEqual({
      ok: true,
      patch: { 'mon-am': 'available', 'tue-pm': 'preferred', 'wed-am': 'unavailable' },
    })
  })

  it("drops every 'unmentioned' entry", () => {
    const result = parseWireResponse(dense({ 'sat-pm': 'preferred' }))
    if (!result.ok) throw new Error('expected ok')
    expect(Object.keys(result.patch)).toEqual(['sat-pm'])
  })

  it('returns an empty patch when nothing was mentioned — not an error', () => {
    const result = parseWireResponse(dense())
    expect(result).toEqual({ ok: true, patch: {} })
  })

  it('returns all 14 when the whole week was spoken to', () => {
    const result = parseWireResponse(dense({}, 'available'))
    if (!result.ok) throw new Error('expected ok')
    expect(Object.keys(result.patch)).toHaveLength(14)
  })
})

describe('parseWireResponse — failures', () => {
  it('rejects null', () => {
    const result = parseWireResponse(null)
    if (result.ok) throw new Error('expected failure')
    expect(result.error.kind).toBe('not-an-object')
  })

  it('rejects a string instead of an object', () => {
    const result = parseWireResponse('unavailable')
    if (result.ok) throw new Error('expected failure')
    expect(result.error.kind).toBe('not-an-object')
  })

  it('rejects truncated JSON handed over as raw text', () => {
    const result = parseWireResponse('{"slots": {"mon-am": "avail')
    if (result.ok) throw new Error('expected failure')
    expect(result.error.kind).toBe('not-an-object')
  })

  it('rejects an array', () => {
    const result = parseWireResponse([])
    if (result.ok) throw new Error('expected failure')
    expect(result.error.kind).toBe('not-an-object')
  })

  it("rejects a missing 'slots' property", () => {
    const result = parseWireResponse({ availability: {} })
    if (result.ok) throw new Error('expected failure')
    expect(result.error.kind).toBe('not-an-object')
  })

  it('rejects a missing slot key', () => {
    const wire = dense()
    delete wire.slots['sun-pm']
    const result = parseWireResponse(wire)
    if (result.ok) throw new Error('expected failure')
    expect(result.error.kind).toBe('missing-slot')
    expect(result.error.detail).toContain('sun-pm')
  })

  it('rejects an unknown slot key', () => {
    const wire = dense()
    wire.slots['mon-morning'] = 'available'
    const result = parseWireResponse(wire)
    if (result.ok) throw new Error('expected failure')
    expect(result.error.kind).toBe('unknown-key')
    expect(result.error.detail).toContain('mon-morning')
  })

  it('rejects a bad enum value', () => {
    const wire = dense()
    wire.slots['thu-am'] = 'maybe' as WireSlotPref
    const result = parseWireResponse(wire)
    if (result.ok) throw new Error('expected failure')
    expect(result.error.kind).toBe('bad-value')
    expect(result.error.detail).toContain('thu-am')
  })

  it('rejects a non-string value', () => {
    const wire = dense()
    ;(wire.slots as Record<string, unknown>)['fri-pm'] = true
    const result = parseWireResponse(wire)
    if (result.ok) throw new Error('expected failure')
    expect(result.error.kind).toBe('bad-value')
  })

  it('reports the unknown key when a misspelling causes both errors at once', () => {
    const wire = dense()
    delete wire.slots['mon-am']
    wire.slots['monday-am'] = 'available'
    const result = parseWireResponse(wire)
    if (result.ok) throw new Error('expected failure')
    expect(result.error.kind).toBe('unknown-key')
  })
})
