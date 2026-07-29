import AsyncStorage from '@react-native-async-storage/async-storage'
import { seedState, type Persisted } from './seed'

export type { Persisted } from './seed'

/**
 * One versioned blob, so a write is atomic and there is no partial-write skew (#20).
 *
 * SHIFTS is not persisted — it is a constant, not state. `activeUser` is not persisted
 * either, so a relaunch always lands on the launch screen, which keeps that screen the
 * reliable root of the demo.
 */
const KEY = 'shift-prototype/v1'
const SCHEMA_VERSION = 1

/**
 * Structural check only. A version mismatch or a corrupt blob reseeds rather than
 * crashing on a reviewer's device (#20) — this is a prototype's storage, not a migration
 * system.
 */
function isPersisted(value: unknown): value is Persisted {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Partial<Persisted>
  return (
    candidate.schemaVersion === SCHEMA_VERSION &&
    Array.isArray(candidate.users) &&
    Array.isArray(candidate.availabilities) &&
    typeof candidate.roster === 'object' &&
    candidate.roster !== null
  )
}

export async function loadState(): Promise<Persisted> {
  try {
    const raw = await AsyncStorage.getItem(KEY)
    if (raw === null) return await resetToSeed()

    const parsed: unknown = JSON.parse(raw)
    if (!isPersisted(parsed)) return await resetToSeed()

    return parsed
  } catch (error) {
    console.warn('[storage] load failed, reseeding', error)
    return await resetToSeed()
  }
}

/**
 * A failed write is logged and otherwise ignored: in-memory state stays authoritative for
 * the session. Retry and conflict handling are out of scope (§12).
 */
export async function saveState(state: Persisted): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(state))
  } catch (error) {
    console.warn('[storage] save failed, continuing with in-memory state', error)
  }
}

export async function resetToSeed(): Promise<Persisted> {
  const state = seedState()
  await saveState(state)
  return state
}
