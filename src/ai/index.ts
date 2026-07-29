import { fakeExplainer } from './fakeExplainer'
import { fakeParser } from './fakeParser'
import type { RosterExplainer } from './explain'
import { MODEL_API_KEY, MODEL_ID } from './modelConfig'
import type { AvailabilityParser } from './parser'

export type AiClients = { parser: AvailabilityParser; explainer: RosterExplainer }

export type { AvailabilityParser, ParseOutcome } from './parser'
export type { ExplainInput, RosterExplainer } from './explain'

/** True once §7 has picked a model *and* a key is present. */
export function hasLiveModel(): boolean {
  return MODEL_ID !== null && MODEL_API_KEY !== undefined && MODEL_API_KEY !== ''
}

/**
 * The app's single entry point to anything that would touch the network.
 *
 * The live pair (`liveParser`, `liveExplainer`) arrives with §7's winner — see §13. Until
 * `modelConfig` names a model there is nothing to construct, so the fakes serve every
 * caller. That is what keeps `npm run verify` offline and keyless, and what lets a
 * reviewer clone this and demo it without a key.
 *
 * Swapping providers later replaces the two live files and the body of this function.
 * Nothing else in the app knows which side it is talking to.
 */
export function createAiClients(): AiClients {
  return { parser: fakeParser, explainer: fakeExplainer }
}
