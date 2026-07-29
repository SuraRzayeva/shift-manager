import { StatusBar } from 'expo-status-bar'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createAiClients } from './src/ai'
import { SHIFTS } from './src/data/seed'
import { loadState, resetToSeed, saveState, type Persisted } from './src/data/storage'
import { allocate, computeGaps, type AllocationContext } from './src/domain/allocate'
import { amendAvailability } from './src/domain/amend'
import { applyManualEdit, emptyAvailability } from './src/domain/availability'
import {
  applyAllocation,
  assignmentsVisibleTo,
  confirmAssignment,
  declineAssignment,
  pinnedFor,
  publish,
  setExplanation,
} from './src/domain/roster'
import type { Availability, SlotId, SlotPref, UserId } from './src/domain/types'
import { SLOT_IDS, WEEK_ID } from './src/domain/week'
import { AvailabilityScreen } from './src/screens/AvailabilityScreen'
import { EmployeeHome } from './src/screens/EmployeeHome'
import { LaunchScreen } from './src/screens/LaunchScreen'
import { LoadingScreen } from './src/screens/LoadingScreen'
import { ManagerScreen } from './src/screens/ManagerScreen'
import { nextPref } from './src/ui'

/**
 * One discriminated union, so `activeUser` and `screen` cannot desynchronise and boot is a
 * state rather than a special case (§9).
 *
 * `availability` is the tap grid — the whole capture surface (#38).
 */
type Nav =
  | { at: 'loading' }
  | { at: 'launch' }
  | { at: 'employee'; userId: UserId; screen: 'home' | 'availability' }
  | { at: 'manager'; userId: UserId; screen: 'roster' }

export default function App() {
  const [state, setState] = useState<Persisted | null>(null)
  const [nav, setNav] = useState<Nav>({ at: 'loading' })
  const [draft, setDraft] = useState<Availability | null>(null)
  const [refusedSlot, setRefusedSlot] = useState<SlotId | null>(null)

  const ai = useMemo(() => createAiClients(), [])
  const explaining = useRef(false)

  useEffect(() => {
    void loadState().then((loaded) => {
      setState(loaded)
      setNav({ at: 'launch' })
    })
  }, [])

  /** The only writer. In-memory state is authoritative; the write is fire-and-forget (§5.2). */
  const commit = useCallback((next: Persisted) => {
    setState(next)
    void saveState(next)
  }, [])

  const goLaunch = useCallback(() => {
    setNav({ at: 'launch' })
    setDraft(null)
    setRefusedSlot(null)
  }, [])

  /**
   * Declared above every conditional return, because hooks cannot be called conditionally.
   * The ref guard stops a second request going out while the first is still in flight —
   * the manager screen can re-render before it resolves.
   */
  const requestExplanation = useCallback(() => {
    if (state === null || explaining.current) return
    explaining.current = true

    const gaps = computeGaps({
      shifts: SHIFTS,
      users: state.users,
      availabilities: state.availabilities,
      assignments: state.roster.assignments,
      declines: state.roster.declines,
    })

    void ai.explainer
      .explain({ assignments: state.roster.assignments, gaps, users: state.users })
      .then((sentence) => {
        commit({ ...state, roster: setExplanation(state.roster, sentence) })
      })
      .finally(() => {
        explaining.current = false
      })
  }, [ai, commit, state])

  if (state === null || nav.at === 'loading') {
    return (
      <>
        <StatusBar style="dark" />
        <LoadingScreen />
      </>
    )
  }

  const ctx: AllocationContext = {
    shifts: SHIFTS,
    users: state.users,
    availabilities: state.availabilities,
  }

  const availabilityFor = (userId: UserId): Availability | null =>
    state.availabilities.find((a) => a.employeeId === userId) ?? null

  const withAvailability = (next: Availability): Availability[] =>
    state.availabilities.some((a) => a.employeeId === next.employeeId)
      ? state.availabilities.map((a) => (a.employeeId === next.employeeId ? next : a))
      : [...state.availabilities, next]

  const setMany = (
    base: Availability,
    slotIds: readonly SlotId[],
    pref: SlotPref,
  ): Availability => slotIds.reduce((acc, slotId) => applyManualEdit(acc, slotId, pref), base)

  if (nav.at === 'launch') {
    return (
      <>
        <StatusBar style="dark" />
        <LaunchScreen
          users={state.users}
          availabilities={state.availabilities}
          onOpenUser={(id) => {
            const opened = state.users.find((u) => u.id === id)
            if (opened === undefined) return
            setRefusedSlot(null)
            setNav(
              opened.role === 'manager'
                ? { at: 'manager', userId: id, screen: 'roster' }
                : { at: 'employee', userId: id, screen: 'home' },
            )
          }}
          onReset={() => {
            void resetToSeed().then((seeded) => {
              setState(seeded)
              goLaunch()
            })
          }}
        />
      </>
    )
  }

  if (nav.at === 'manager') {
    const gaps = computeGaps({
      shifts: SHIFTS,
      users: state.users,
      availabilities: state.availabilities,
      assignments: state.roster.assignments,
      declines: state.roster.declines,
    })

    return (
      <>
        <StatusBar style="dark" />
        <ManagerScreen
          users={state.users}
          availabilities={state.availabilities}
          roster={state.roster}
          shifts={SHIFTS}
          gaps={gaps}
          onFill={() => {
            const result = allocate({
              shifts: SHIFTS,
              users: state.users,
              availabilities: state.availabilities,
              pinned: pinnedFor(state.roster),
              declines: state.roster.declines,
            })
            commit({ ...state, roster: applyAllocation(state.roster, result) })
          }}
          onPublish={() => {
            // The clock lives here. Domain functions never read one (#21).
            commit({ ...state, roster: publish(state.roster, new Date().toISOString()) })
          }}
          onNeedExplanation={requestExplanation}
          onBack={goLaunch}
        />
      </>
    )
  }

  const userId = nav.userId
  const user = state.users.find((u) => u.id === userId)
  if (user === undefined) {
    goLaunch()
    return null
  }

  if (nav.screen === 'availability' && draft !== null) {
    return (
      <>
        <StatusBar style="dark" />
        <AvailabilityScreen
          draft={draft}
          onCycle={(slotId) =>
            setDraft(applyManualEdit(draft, slotId, nextPref[draft.slots[slotId]]))
          }
          onSetDay={(slots, pref) => setDraft(setMany(draft, slots, pref))}
          onClearAll={() => setDraft(setMany(draft, SLOT_IDS, 'unavailable'))}
          onConfirm={() => {
            commit({ ...state, availabilities: withAvailability(draft) })
            setDraft(null)
            setNav({ at: 'employee', userId, screen: 'home' })
          }}
          onBack={() => setNav({ at: 'employee', userId, screen: 'home' })}
        />
      </>
    )
  }

  const availability = availabilityFor(userId)

  return (
    <>
      <StatusBar style="dark" />
      <EmployeeHome
        user={user}
        availability={availability}
        shifts={assignmentsVisibleTo(state.roster, userId)}
        refusedSlot={refusedSlot}
        onPickAvailability={() => {
          setDraft(availability ?? emptyAvailability(userId, WEEK_ID))
          setNav({ at: 'employee', userId, screen: 'availability' })
        }}
        onConfirm={(slotId) =>
          commit({ ...state, roster: confirmAssignment(state.roster, slotId, userId) })
        }
        onDecline={(slotId, note) =>
          commit({
            ...state,
            roster: declineAssignment(state.roster, slotId, userId, ctx, note),
          })
        }
        onAmend={(slotId) => {
          if (availability === null) return
          const result = amendAvailability(
            availability,
            state.roster,
            slotId,
            nextPref[availability.slots[slotId]],
            ctx,
          )
          if (result.refused) {
            setRefusedSlot(slotId)
            return
          }
          setRefusedSlot(null)
          commit({
            ...state,
            availabilities: withAvailability(result.availability),
            roster: result.roster,
          })
        }}
        onBack={goLaunch}
      />
    </>
  )
}
