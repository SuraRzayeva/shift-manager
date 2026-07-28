export const color = {
  ink: "#12161C", // primary text
  muted: "#6B7480", // secondary text
  line: "#E4E7EC", // borders
  surface: "#FFFFFF",
  canvas: "#F7F8FA", // page background

  // domain states — the palette IS the state machine
  available: "#1B7F5A",
  preferred: "#0E5C40", // a stronger form of available, not a separate idea
  unavailable: "#B4442F",
  submitted: "#B5820A", // anything waiting: availability not yet planned,
  // shift not yet confirmed
  confirmed: "#2C5FD9",
  short: "#B4442F", // understaffed shift. deliberately the same red as
  // unavailable: different subject, and the label
  // always says which
} as const;

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 40 } as const;

export const text = {
  title: { fontSize: 24, fontWeight: "700" as const },
  body: { fontSize: 16, fontWeight: "400" as const },
  label: { fontSize: 13, fontWeight: "600" as const },
} as const;

export const radius = 12;
export const hitTarget = 48; // minimum tap target
