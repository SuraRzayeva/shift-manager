import type { AvailabilityPatch } from '../domain/types'

/**
 * Failure is a value, never a throw. That is what lets the review screen fall through to
 * the manual grid (#7) instead of the app showing an error — submission never fails.
 */
export type ParseOutcome =
  | { ok: true; patch: AvailabilityPatch }
  | { ok: false; reason: 'no-key' | 'network' | 'bad-response'; detail?: string }

export interface AvailabilityParser {
  parse(text: string, weekId: string): Promise<ParseOutcome>
}
