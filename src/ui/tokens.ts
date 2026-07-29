export const color = {
  ink: "#0F141B", // primary text
  inkSoft: "#414A58", // secondary text on a light surface
  muted: "#828C9F", // tertiary text, no-demand states
  line: "#E9ECF2", // hairlines and unselected borders
  surface: "#FFFFFF", // cards, chips
  canvas: "#F6F8FB", // page background — bright, not grey
  accent: "#0A7AFF", // system-blue accent for primary actions
  accentTint: "#E9F2FF", // avatars and other neutral identity surfaces
  neutralTint: "#EDF0F6", // a resting surface that still reads as a chip against canvas

  // domain states — the palette IS the state machine.
  // each state is a pair: `ink` for text and glyphs, `Tint` for the surface behind it.
  // the inks are muted rather than saturated and the tints are pastel, so a full week of
  // chips reads calm; every pair still clears WCAG AA at label sizes.
  // two shades of the same green, far enough apart to tell at a glance
  available: "#18855F",
  availableTint: "#E4F5EC",
  preferred: "#084531", // a stronger form of yes — deeper, same hue family
  preferredTint: "#C4E4D3",
  // 'not available' is an ordinary answer, so it is quiet rather than coloured. It is the
  // resting state of every chip, and 14 alarm-red cells on open read as 14 errors.
  unavailable: "#79839A",
  unavailableTint: "#EDF0F6",
  submitted: "#8E6A1A", // anything waiting: availability not yet planned,
  submittedTint: "#FBF3E2", // shift not yet confirmed
  confirmed: "#3660C9",
  confirmedTint: "#E9EEFC",
  short: "#B0546B", // understaffed shift — the one state that IS a problem, so it is
  shortTint: "#FBEEF1", // the only coloured-warning pair left
} as const;

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 } as const;

// iOS-like scale. System fonts only, so no font loading and no splash-blocking state.
export const text = {
  largeTitle: { fontSize: 34, fontWeight: "700" as const, letterSpacing: -0.6 },
  title: { fontSize: 24, fontWeight: "700" as const, letterSpacing: -0.3 },
  headline: { fontSize: 19, fontWeight: "700" as const, letterSpacing: -0.2 },
  body: { fontSize: 17, fontWeight: "400" as const },
  callout: { fontSize: 16, fontWeight: "600" as const },
  label: { fontSize: 13, fontWeight: "600" as const },
  caption: { fontSize: 12, fontWeight: "600" as const, letterSpacing: 0.4 },
} as const;

// Glyphs draw smaller than letters at the same font size, so icons get their own scale
// rather than inheriting the text they sit beside.
export const iconSize = { sm: 16, md: 19, lg: 23 } as const;

export const radius = 16; // cards
export const radiusSm = 12; // chips and inner elements
export const radiusPill = 999;

export const hitTarget = 48; // minimum tap target
export const hitTargetLg = 54; // availability chips — the most-tapped thing in the app

// Soft elevation rather than borders. Cards should feel like they sit above the canvas.
export const shadow = {
  card: {
    shadowColor: "#0F141B",
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  pressed: {
    shadowColor: "#0F141B",
    shadowOpacity: 0.03,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
} as const;
