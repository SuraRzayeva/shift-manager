import type {
  Availability,
  AvailabilityPatch,
  SlotId,
  SlotPref,
  User,
  UserId,
} from './types'
import { emptySlots } from './week'

export function emptyAvailability(employeeId: UserId, weekId: string): Availability {
  return { employeeId, weekId, slots: emptySlots(), rawText: [] }
}

/**
 * Overwrites only the slots present in `patch` and appends `rawText`. Everything else
 * keeps its prior value — a second submission amends rather than replaces (SPEC #4),
 * which is only safe because the wire format makes omission detectable (#5).
 */
export function mergeAvailability(
  prior: Availability,
  patch: AvailabilityPatch,
  rawText: string,
): Availability {
  const slots = { ...prior.slots }
  for (const slotId of Object.keys(patch) as SlotId[]) {
    const pref = patch[slotId]
    if (pref !== undefined) slots[slotId] = pref
  }
  return { ...prior, slots, rawText: [...prior.rawText, rawText] }
}

export function applyManualEdit(
  availability: Availability,
  slotId: SlotId,
  pref: SlotPref,
): Availability {
  return { ...availability, slots: { ...availability.slots, [slotId]: pref } }
}

/** Counts employees only. The manager is never "missing". */
export function submissionStatus(
  users: User[],
  availabilities: Availability[],
): { submitted: number; total: number; missing: UserId[] } {
  const employees = users.filter((u) => u.role === 'employee')
  const submittedIds = new Set(availabilities.map((a) => a.employeeId))
  const missing = employees.filter((e) => !submittedIds.has(e.id)).map((e) => e.id)
  return { submitted: employees.length - missing.length, total: employees.length, missing }
}
