import { DEMO_SUBMISSIONS } from '../data/seed'
import type { AvailabilityPatch } from '../domain/types'
import type { AvailabilityParser, ParseOutcome } from './parser'

/**
 * Anything typed that is not a demo sentence gets this. Deliberately **not** empty: an
 * empty patch would open a blank grid and read as a bug to anyone typing their own
 * sentence during a demo (§6.1).
 */
const PLAUSIBLE_PATCH: AvailabilityPatch = {
  'tue-pm': 'available',
  'wed-pm': 'available',
  'thu-pm': 'preferred',
}

/**
 * Case, spacing, punctuation and curly-vs-straight apostrophes all vary between the
 * seeded sentence and what someone types on a phone keyboard, so match on a normalised
 * form rather than the raw string.
 */
function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[^a-z0-9' ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Canned answers. Used by tests, and by the app whenever no key is present. */
export const fakeParser: AvailabilityParser = {
  async parse(text: string): Promise<ParseOutcome> {
    const wanted = normalise(text)
    const match = DEMO_SUBMISSIONS.find((s) => normalise(s.sentence) === wanted)
    return { ok: true, patch: { ...(match ? match.patch : PLAUSIBLE_PATCH) } }
  },
}
