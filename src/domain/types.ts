export type Weekday = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun'
export type SlotPart = 'am' | 'pm'
export type SlotId = `${Weekday}-${SlotPart}` // 14 values

export type UserId = string
export type Role = 'manager' | 'employee'

export type User = {
  id: UserId
  name: string
  role: Role
  contractShifts: number // hard weekly cap; 0 for the manager
}

/** Stored preference. Three states. */
export type SlotPref = 'unavailable' | 'available' | 'preferred'

/** Wire preference. Four states — `unmentioned` never reaches storage. */
export type WireSlotPref = SlotPref | 'unmentioned'

/** Model output: every SlotId present. Absence is a validation error. */
export type WirePatch = { slots: Record<SlotId, WireSlotPref> }

/** Post-validation: only the slots the sentence actually spoke to. */
export type AvailabilityPatch = Partial<Record<SlotId, SlotPref>>

export type Availability = {
  employeeId: UserId
  weekId: string
  slots: Record<SlotId, SlotPref> // always all 14 keys
  rawText: string[] // every sentence submitted, newest last
}

export type Shift = {
  slotId: SlotId
  requiredHeadcount: number
}

export type Assignment = {
  slotId: SlotId
  employeeId: UserId
  status: 'pending' | 'confirmed'
}

export type Decline = {
  slotId: SlotId
  employeeId: UserId
  note?: string
}

export type Roster = {
  weekId: string
  assignments: Assignment[]
  declines: Decline[]
  publishedAt: string | null // ISO; supplied by the caller, never read from a clock in domain
  explanation: string | null // model prose, display only; cleared on any coverage change
}

export type GapReason =
  | 'no-one-available'
  | 'all-declined'
  | 'all-at-contract-limit'
  /**
   * Someone could still take this slot — the allocator just has not run since the
   * opening appeared. Reached after a decline, before Re-run. See SPEC §4.3.
   */
  | 'not-yet-allocated'

export type Gap = {
  slotId: SlotId
  shortfall: number // required minus filled
  reason: GapReason
  nearMisses: UserId[] // who to call — see SPEC §4.3
}

export type AllocationResult = {
  assignments: Assignment[]
  gaps: Gap[]
}

export type RosterState = 'draft' | 'awaiting' | 'short' | 'confirmed'
