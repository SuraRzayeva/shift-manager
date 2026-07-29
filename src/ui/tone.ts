import { icon } from './icons'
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

export type ToneStyle = {
  /** Surface behind the content. */
  tint: string
  /** Text and glyphs on that surface. */
  ink: string
}

/**
 * Every value comes from tokens.ts — no new hex is introduced here.
 *
 * A tint-plus-strong-ink pair rather than a saturated fill: it reads brighter, it lets the
 * label carry real typographic weight, and every pair clears WCAG AA at label sizes —
 * which the old white-on-amber did not.
 *
 * `covered` reuses the `available` green for the same reason `short` reuses the
 * `unavailable` red (#28): person-states and shift-states describe different subjects and
 * never need distinguishing inside one component, and the colour-plus-label rule makes it
 * unambiguous wherever both appear on a screen.
 */
export const toneStyle: Record<Tone, ToneStyle> = {
  unavailable: { tint: color.unavailableTint, ink: color.unavailable },
  available: { tint: color.availableTint, ink: color.available },
  preferred: { tint: color.preferredTint, ink: color.preferred },
  covered: { tint: color.availableTint, ink: color.available },
  short: { tint: color.shortTint, ink: color.short },
  'no-demand': { tint: color.neutralTint, ink: color.muted },
  submitted: { tint: color.submittedTint, ink: color.submitted },
  confirmed: { tint: color.confirmedTint, ink: color.confirmed },
  // neutralTint rather than canvas: a pill tinted the same colour as the page behind it
  // is not a pill, it is floating text.
  neutral: { tint: color.neutralTint, ink: color.inkSoft },
}

type PrefTone = 'unavailable' | 'available' | 'preferred'

/**
 * The word that rides alongside the colour in an availability cell (#8.2). Colour is
 * never the only signal, so this map is not optional decoration.
 */
export const prefLabel: Record<PrefTone, string> = {
  unavailable: "Can't",
  available: 'Can',
  preferred: 'Prefer',
}

/** A glyph reinforcing the word, so the state is legible at a glance while scanning. */
export const prefGlyph: Record<PrefTone, string> = {
  // No glyph on the resting state. A big ✕ on every unpicked cell made an untouched week
  // look like fourteen rejections rather than a blank form.
  unavailable: '',
  available: icon.can,
  preferred: icon.prefer,
}

/** Where a tap on a slot takes it. A UI decision, so it lives with the labels. */
export const nextPref: Record<PrefTone, PrefTone> = {
  unavailable: 'available',
  available: 'preferred',
  preferred: 'unavailable',
}

/** Why a shift is short, in words a manager can act on. Keyed like domain's GapReason. */
export type ReasonKey =
  | 'no-one-available'
  | 'all-declined'
  | 'all-at-contract-limit'
  | 'not-yet-allocated'

export const reasonLabel: Record<ReasonKey, string> = {
  'no-one-available': 'nobody was free',
  'all-declined': 'everyone who was free turned it down',
  'all-at-contract-limit': 'everyone free is at their contract limit',
  'not-yet-allocated': 'still fillable — re-run to cover it',
}
