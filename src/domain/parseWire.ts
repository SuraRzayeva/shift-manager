import type { AvailabilityPatch, SlotId, WireSlotPref } from './types'
import { SLOT_IDS } from './week'

export type ParseFailure = {
  kind: 'not-an-object' | 'missing-slot' | 'unknown-key' | 'bad-value'
  detail: string
}

export type WireParseResult =
  | { ok: true; patch: AvailabilityPatch }
  | { ok: false; error: ParseFailure }

const WIRE_VALUES: readonly WireSlotPref[] = [
  'unavailable',
  'available',
  'preferred',
  'unmentioned',
]

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isWireValue(value: unknown): value is WireSlotPref {
  return typeof value === 'string' && (WIRE_VALUES as readonly string[]).includes(value)
}

/** Short, quotable description of a bad value, for ParseFailure.detail. */
function describe(value: unknown): string {
  if (value === null) return 'null'
  if (Array.isArray(value)) return 'an array'
  if (typeof value === 'string') return JSON.stringify(value)
  return typeof value
}

function fail(kind: ParseFailure['kind'], detail: string): WireParseResult {
  return { ok: false, error: { kind, detail } }
}

/**
 * The only place the 4-state wire type becomes the 3-state stored type.
 *
 * Requires `raw.slots` to hold exactly the 14 SlotId keys, each a WireSlotPref, then
 * drops every 'unmentioned' entry. A missing key is an error rather than an implied
 * 'unmentioned': that is what makes model omission detectable instead of silent data
 * loss (SPEC #5).
 *
 * Unknown keys are reported before missing ones. A misspelled key produces both errors
 * at once, and naming the key actually received is the more useful diagnostic.
 */
export function parseWireResponse(raw: unknown): WireParseResult {
  if (!isPlainObject(raw)) {
    return fail('not-an-object', `expected an object, received ${describe(raw)}`)
  }

  const slots = raw.slots
  if (!isPlainObject(slots)) {
    return fail('not-an-object', `expected 'slots' to be an object, received ${describe(slots)}`)
  }

  const received = new Set(Object.keys(slots))
  const expected = new Set<string>(SLOT_IDS)

  for (const key of received) {
    if (!expected.has(key)) return fail('unknown-key', `unexpected slot key ${describe(key)}`)
  }
  for (const slotId of SLOT_IDS) {
    if (!received.has(slotId)) return fail('missing-slot', `missing slot '${slotId}'`)
  }

  const patch: AvailabilityPatch = {}
  for (const slotId of SLOT_IDS) {
    const value = slots[slotId]
    if (!isWireValue(value)) {
      return fail('bad-value', `slot '${slotId}' has invalid value ${describe(value)}`)
    }
    if (value !== 'unmentioned') patch[slotId as SlotId] = value
  }

  return { ok: true, patch }
}
