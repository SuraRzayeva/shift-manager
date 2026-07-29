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
  available: "#14805C",
  availableTint: "#E7F5EF",
  preferred: "#0C6146", // a stronger form of available, not a separate idea
  preferredTint: "#D9EDE4",
  unavailable: "#B0546B", // a soft rose, not a warning red — this is someone's answer,
  unavailableTint: "#FBEEF1", // not an error
  submitted: "#8E6A1A", // anything waiting: availability not yet planned,
  submittedTint: "#FBF3E2", // shift not yet confirmed
  confirmed: "#3660C9",
  confirmedTint: "#E9EEFC",
  short: "#B0546B", // understaffed shift. deliberately the same rose as
  shortTint: "#FBEEF1", // unavailable: different subject, and the label
  // always says which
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
