import type { SlotId, SlotPart, SlotPref, Weekday } from './types'

/** The one week this prototype plans. No clock is read anywhere in src/domain/. */
export const WEEK_ID = '2026-W31'

/** Display only. Never parsed, never compared against a date. */
export const DEADLINE_LABEL = 'closes Fri 18:00'

const WEEKDAYS: readonly Weekday[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']
const PARTS: readonly SlotPart[] = ['am', 'pm']

/**
 * All 14 slots, day-major: mon-am, mon-pm, tue-am … sun-pm.
 * Derived rather than hand-listed so the list cannot silently lose a slot, and the
 * order is fixed because it is the deterministic tiebreak for slot ordering (§4.3).
 */
export const SLOT_IDS: readonly SlotId[] = WEEKDAYS.flatMap((day) =>
  PARTS.map((part) => `${day}-${part}` as SlotId),
)

const DAY_LABEL: Record<Weekday, string> = {
  mon: 'Mon',
  tue: 'Tue',
  wed: 'Wed',
  thu: 'Thu',
  fri: 'Fri',
  sat: 'Sat',
  sun: 'Sun',
}

// 'evening' rather than 'afternoon': it is the word the product already uses for the
// second half of a day — see decisions.md ("Friday evening is one short") and §7.4.
const PART_LABEL: Record<SlotPart, string> = { am: 'morning', pm: 'evening' }

export function slotLabel(slotId: SlotId): string {
  const [day, part] = slotId.split('-') as [Weekday, SlotPart]
  return `${DAY_LABEL[day]} ${PART_LABEL[part]}`
}

/**
 * Every slot 'unavailable'. The absence of a statement is never read as consent.
 * Returns a fresh object each call — callers merge into it.
 */
export function emptySlots(): Record<SlotId, SlotPref> {
  const slots = {} as Record<SlotId, SlotPref>
  for (const slotId of SLOT_IDS) slots[slotId] = 'unavailable'
  return slots
}
