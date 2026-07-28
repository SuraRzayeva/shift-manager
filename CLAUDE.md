@AGENTS.md

# Project

Expo + TypeScript prototype. Availability → allocation → confirmation loop.
Four users via a role switcher. No backend, no router.

# Spec

- docs/SPEC.md is the implementation spec: files, signatures, tests, scope.
  Read it before writing any code. It is authoritative over your assumptions.
- docs/decisions.md is the product reasoning behind it.
- If the spec is wrong, say so and fix the spec. Do not quietly build
  something else.

# Commands

- npm run verify ← tsc --noEmit && jest
- npx expo start

# Architecture

- src/domain/ is pure: no I/O, no React, no async. All business logic here.
- src/data/ is the only place AsyncStorage is touched.
- src/ai/ is the only place the network is touched.
- src/ui/ is presentation only: it never imports from domain, data or ai.
- Screens are thin: they call domain + data, they contain no logic.

# Design

- All colours, spacing and type come from src/ui/tokens.ts. Never hardcode
  a hex value, a pixel spacing, or a font size in a screen.
- State is never communicated by colour alone — always colour + a text label.
- Interactive elements are at least 48pt tall.
- Use system fonts. No custom font loading.

# Rules

- Every function in src/domain/ needs a test in **tests**/.
- Run npm run verify before saying a task is done. Show me the output.
- Do not add libraries without asking.
