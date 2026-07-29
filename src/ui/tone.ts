import { color } from './tokens'

/**
 * The states the design system can render, named in the UI's own vocabulary.
 *
 * These are string literals rather than an import from `src/domain/` — §3 forbids
 * `src/ui/` importing domain, and structural typing means a screen can still pass a
 * `SlotPref` straight through without a cast. That keeps the state→colour mapping here,
 * in the design system, instead of scattered across screens.
 */
export type Tone =
  // a person's answer
  | 'unavailable'
  | 'available'
  | 'preferred'
  // a shift's coverage
  | 'covered'
  | 'short'
  | 'no-demand'
  // process states
  | 'submitted'
  | 'confirmed'
  | 'neutral'

/**
 * Every value comes from tokens.ts — no new hex is introduced here.
 *
 * `covered` reuses the `available` green for the same reason `short` reuses the
 * `unavailable` red (#28): person-states and shift-states describe different subjects and
 * never need distinguishing inside one component, and the colour-plus-label rule makes it
 * unambiguous wherever both appear on a screen.
 */
export const toneColor: Record<Tone, string> = {
  unavailable: color.unavailable,
  available: color.available,
  preferred: color.preferred,
  covered: color.available,
  short: color.short,
  'no-demand': color.muted,
  submitted: color.submitted,
  confirmed: color.confirmed,
  neutral: color.muted,
}
