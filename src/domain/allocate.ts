import type {
  AllocationResult,
  Assignment,
  Availability,
  Decline,
  Gap,
  Shift,
  SlotId,
  SlotPref,
  User,
  UserId,
} from './types'
import { SLOT_IDS } from './week'

/**
 * Everything allocation needs that does not live on the roster. Bundled because any
 * event that reopens a slot has to refill it, and passing three arguments through every
 * such call site is how one of them eventually gets forgotten.
 */
export type AllocationContext = {
  shifts: Shift[]
  users: User[]
  availabilities: Availability[]
}

export type GapInput = {
  shifts: Shift[]
  users: User[]
  availabilities: Availability[]
  assignments: Assignment[]
  declines: Decline[]
}

export type AllocateInput = {
  shifts: Shift[]
  users: User[] // manager filtered out here, not by the caller
  availabilities: Availability[]
  pinned: Assignment[] // immovable — always from pinnedFor(roster)
  declines: Decline[] // hard (employee, slot) exclusions
}

export type Candidate = { employee: User; pref: SlotPref; assignedCount: number }

const PREF_RANK: Record<SlotPref, number> = { preferred: 0, available: 1, unavailable: 2 }

/**
 * A total order, so there are no ties and no run-to-run drift:
 * preferred first, then lowest contract load, then employeeId.
 */
export function compareCandidates(a: Candidate, b: Candidate): number {
  const byPref = PREF_RANK[a.pref] - PREF_RANK[b.pref]
  if (byPref !== 0) return byPref

  const loadA = a.assignedCount / a.employee.contractShifts
  const loadB = b.assignedCount / b.employee.contractShifts
  if (loadA !== loadB) return loadA - loadB

  return a.employee.id < b.employee.id ? -1 : a.employee.id > b.employee.id ? 1 : 0
}

function employeesOf(users: User[]): User[] {
  return users.filter((u) => u.role === 'employee')
}

/** No availability record at all reads as 'unavailable' — silence is never consent. */
function prefFor(
  employeeId: UserId,
  slotId: SlotId,
  availabilities: Availability[],
): SlotPref {
  const found = availabilities.find((a) => a.employeeId === employeeId)
  return found ? found.slots[slotId] : 'unavailable'
}

function hasSubmitted(employeeId: UserId, availabilities: Availability[]): boolean {
  return availabilities.some((a) => a.employeeId === employeeId)
}

function hasDeclined(employeeId: UserId, slotId: SlotId, declines: Decline[]): boolean {
  return declines.some((d) => d.employeeId === employeeId && d.slotId === slotId)
}

function countAssignedPerEmployee(assignments: Assignment[]): Map<UserId, number> {
  const counts = new Map<UserId, number>()
  for (const a of assignments) counts.set(a.employeeId, (counts.get(a.employeeId) ?? 0) + 1)
  return counts
}

function slotIndex(slotId: SlotId): number {
  return SLOT_IDS.indexOf(slotId)
}

function bySlotOrder<T extends { slotId: SlotId }>(a: T, b: T): number {
  return slotIndex(a.slotId) - slotIndex(b.slotId)
}

function sortedIds(ids: UserId[]): UserId[] {
  return [...new Set(ids)].sort()
}

/**
 * Fewest eligible candidates first, ties broken by SLOT_IDS index.
 *
 * Eligibility here is the same rule the fill step uses, evaluated with every employee
 * at zero assignments — an ordering built on a different definition of "eligible" than
 * the fill step would prioritise the wrong slots. It therefore does not see capacity
 * already consumed by pinned rows; that is a known approximation, not an oversight.
 */
export function orderSlotsByScarcity(
  shifts: Shift[],
  users: User[],
  availabilities: Availability[],
  declines: Decline[],
): SlotId[] {
  const employees = employeesOf(users)

  const candidateCount = (slotId: SlotId): number =>
    employees.filter(
      (e) =>
        prefFor(e.id, slotId, availabilities) !== 'unavailable' &&
        !hasDeclined(e.id, slotId, declines) &&
        e.contractShifts > 0,
    ).length

  return shifts
    .map((s) => s.slotId)
    .sort((a, b) => candidateCount(a) - candidateCount(b) || slotIndex(a) - slotIndex(b))
}

/**
 * Starts from `pinned` and fills each shift's remaining openings, scarcest slot first.
 * Pinned rows are returned unchanged alongside the new ones, which is what makes
 * applyAllocation's wholesale replace safe.
 */
export function allocate(input: AllocateInput): AllocationResult {
  const employees = employeesOf(input.users)
  const assignments: Assignment[] = input.pinned.map((a) => ({ ...a }))
  const assignedCount = countAssignedPerEmployee(assignments)

  const shiftBySlot = new Map(input.shifts.map((s) => [s.slotId, s]))
  const order = orderSlotsByScarcity(
    input.shifts,
    employees,
    input.availabilities,
    input.declines,
  )

  for (const slotId of order) {
    const shift = shiftBySlot.get(slotId)
    if (!shift) continue

    const takenHere = new Set(
      assignments.filter((a) => a.slotId === slotId).map((a) => a.employeeId),
    )
    let openings = Math.max(0, shift.requiredHeadcount - takenHere.size)

    while (openings > 0) {
      const candidates: Candidate[] = employees
        .filter((e) => !takenHere.has(e.id))
        .filter((e) => prefFor(e.id, slotId, input.availabilities) !== 'unavailable')
        .filter((e) => !hasDeclined(e.id, slotId, input.declines))
        .filter((e) => (assignedCount.get(e.id) ?? 0) < e.contractShifts)
        .map((e) => ({
          employee: e,
          pref: prefFor(e.id, slotId, input.availabilities),
          assignedCount: assignedCount.get(e.id) ?? 0,
        }))

      if (candidates.length === 0) break

      const best = [...candidates].sort(compareCandidates)[0]
      assignments.push({ slotId, employeeId: best.employee.id, status: 'pending' })
      assignedCount.set(best.employee.id, (assignedCount.get(best.employee.id) ?? 0) + 1)
      takenHere.add(best.employee.id)
      openings--
    }
  }

  assignments.sort(
    (a, b) =>
      bySlotOrder(a, b) || (a.employeeId < b.employeeId ? -1 : a.employeeId > b.employeeId ? 1 : 0),
  )

  return {
    assignments,
    gaps: computeGaps({
      shifts: input.shifts,
      users: input.users,
      availabilities: input.availabilities,
      assignments,
      declines: input.declines,
    }),
  }
}

/**
 * Always derived, never stored — so a decline cannot leave a stale gap behind.
 *
 * A waterfall, which is what makes each GapReason reachable and nearMisses mean
 * something concrete ("who do I call"). The pool starts from employees not already
 * working this slot, because they cannot fill a second opening in it.
 */
export function computeGaps(input: GapInput): Gap[] {
  const employees = employeesOf(input.users)
  const assignedCount = countAssignedPerEmployee(input.assignments)
  const gaps: Gap[] = []

  for (const shift of input.shifts) {
    const filled = input.assignments.filter((a) => a.slotId === shift.slotId).length
    const shortfall = shift.requiredHeadcount - filled
    if (shortfall <= 0) continue

    const takenHere = new Set(
      input.assignments.filter((a) => a.slotId === shift.slotId).map((a) => a.employeeId),
    )
    const pool = employees.filter((e) => !takenHere.has(e.id))

    // Stage 1 — anyone who did not rule the slot out.
    const notUnavailable = pool.filter(
      (e) => prefFor(e.id, shift.slotId, input.availabilities) !== 'unavailable',
    )
    if (notUnavailable.length === 0) {
      // Someone who never submitted is not a near miss — there is no answer to revisit.
      gaps.push({
        slotId: shift.slotId,
        shortfall,
        reason: 'no-one-available',
        nearMisses: sortedIds(
          pool.filter((e) => hasSubmitted(e.id, input.availabilities)).map((e) => e.id),
        ),
      })
      continue
    }

    // Stage 2 — minus those who refused it.
    const notDeclined = notUnavailable.filter(
      (e) => !hasDeclined(e.id, shift.slotId, input.declines),
    )
    if (notDeclined.length === 0) {
      gaps.push({
        slotId: shift.slotId,
        shortfall,
        reason: 'all-declined',
        nearMisses: sortedIds(notUnavailable.map((e) => e.id)),
      })
      continue
    }

    // Stage 3 — minus those with no contract capacity left.
    const withCapacity = notDeclined.filter(
      (e) => (assignedCount.get(e.id) ?? 0) < e.contractShifts,
    )
    if (withCapacity.length === 0) {
      gaps.push({
        slotId: shift.slotId,
        shortfall,
        reason: 'all-at-contract-limit',
        nearMisses: sortedIds(notDeclined.map((e) => e.id)),
      })
      continue
    }

    // Nothing emptied the pool: the slot is fillable and simply has not been allocated
    // since the opening appeared. The near misses are the people a Re-run would use.
    gaps.push({
      slotId: shift.slotId,
      shortfall,
      reason: 'not-yet-allocated',
      nearMisses: sortedIds(withCapacity.map((e) => e.id)),
    })
  }

  return gaps.sort(bySlotOrder)
}
