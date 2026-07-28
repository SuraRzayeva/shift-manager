@AGENTS.md

# Project

Expo + TypeScript prototype. Availability → allocation → confirmation loop.
Four users via a role switcher. No backend, no router.

# Commands

- npm run verify ← tsc --noEmit && jest
- npx expo start

# Architecture

- src/domain/ is pure: no I/O, no React, no async. All business logic here.
- src/data/ is the only place AsyncStorage is touched.
- src/ai/ is the only place the network is touched.
- Screens are thin: they call domain + data, they contain no logic.

# Rules

- Every function in src/domain/ needs a test in **tests**/.
- Run npm run verify before saying a task is done. Show me the output.
- Do not add libraries without asking.
