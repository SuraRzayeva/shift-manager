import type { AllocationContext } from './allocate'
import { applyManualEdit } from './availability'
import { declineAssignment } from './roster'
import type { Availability, Roster, SlotId, SlotPref } from './types'

/** The note the manager sees on the gap card when an amendment reopened the slot. */
export const AMENDED_NOTE = 'availability changed'

/** The amended record replaces its old version — or joins the list if it is the first. */
function withAvailability(list: Availability[], next: Availability): Availability[] {
  if (!list.some((a) => a.employeeId === next.employeeId)) return [...list, next]
  return list.map((a) => (a.employeeId === next.employeeId ? next : a))
}

/**
 * A late change to availability, checked against what the employee has already been
 * told. Availability keeps changing — that is the premise — but a commitment already
 * confirmed is never silently revoked (#24).
 */
export function amendAvailability(
  availability: Availability,
  roster: Roster,
  slotId: SlotId,
  pref: SlotPref,
  ctx: AllocationContext,
): { availability: Availability; roster: Roster; refused: boolean } {
  const assignment = roster.assignments.find(
    (a) => a.slotId === slotId && a.employeeId === availability.employeeId,
  )

  // Confirmed: refuse. The UI shows the slot locked — decline it to change.
  if (assignment?.status === 'confirmed') {
    return { availability, roster, refused: true }
  }

  const edited = applyManualEdit(availability, slotId, pref)

  // Pending, and they are no longer free: auto-decline, so the manager's gap list
  // explains itself without anyone typing a note.
  if (assignment?.status === 'pending' && pref === 'unavailable') {
    // The refill inside declineAssignment must see the *amended* record. Handed the
    // stale one it would still exclude this employee from this slot via the decline, but
    // would read their old answer for every other slot it touches.
    const refillCtx: AllocationContext = {
      ...ctx,
      availabilities: withAvailability(ctx.availabilities, edited),
    }
    return {
      availability: edited,
      roster: declineAssignment(
        roster,
        slotId,
        edited.employeeId,
        refillCtx,
        AMENDED_NOTE,
      ),
      refused: false,
    }
  }

  return { availability: edited, roster, refused: false }
}
