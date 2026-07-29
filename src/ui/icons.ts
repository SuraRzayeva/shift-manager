/**
 * Icons, without an icon library.
 *
 * Deliberately small. A sun/moon pair for Morning/Evening was tried and removed: `☀` is
 * thin line art and `☾` is a heavy solid crescent, so side by side they looked like two
 * different icon sets — and neither told you anything the word next to it did not. An icon
 * that only decorates is worse than no icon.
 *
 * `@expo/vector-icons` is not installed, and adding it would break two rules at once:
 * §12's commitment to no dependencies, and CLAUDE.md's "use system fonts, no custom font
 * loading" — an icon library *is* an icon font.
 *
 * So these are Unicode symbols from the Basic Multilingual Plane, which the system font
 * draws as monochrome glyphs and which therefore take `color` like any other text. Every
 * one below was rendered on device and checked before being used here.
 *
 * Two things to know if you add to this list:
 *
 * - **`︎` matters.** VARIATION SELECTOR-15 forces text presentation. Without it, iOS
 *   draws U+2600 as a colour emoji sun; with it, a thin line-art sun.
 * - **Nothing above U+FFFF.** Emoji proper (📅 👥 🔔) render in colour, ignore `color`, and
 *   sit on a different baseline. They are not usable as UI icons.
 *
 * These never replace a state word — they reinforce it, so the colour-plus-label rule
 * still holds (#8.2).
 */
export const icon = {
  can: '✓', // ✓
  prefer: '★', // ★
  cant: '✕', // ✕
  waiting: '◷', // ◷ quarter-clock — waiting, not an error
  short: '⚠︎', // ⚠ triangle
  call: '✆', // ✆ handset
  // Chevrons are drawn, not glyphs — see Chevron.tsx.
} as const
