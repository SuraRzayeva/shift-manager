/**
 * The only place a model ID, endpoint or sampling parameter appears (§6.1).
 *
 * MODEL_ID and ENDPOINT are deliberately null: the provider is undecided until the eval
 * in §7 runs, and this is the one file waiting on that answer (#25, §13). The whole app
 * builds, tests and demos against the fakes until then.
 *
 * EXPO_PUBLIC_* is inlined into the bundle at build time — a demo shortcut, not a secret
 * (§12).
 */
export const MODEL_API_KEY: string | undefined = process.env.EXPO_PUBLIC_MODEL_API_KEY

export const MODEL_ID: string | null = null
export const ENDPOINT: string | null = null

/** Sampling is set for determinism, not variety: this is extraction, not writing (§6.3). */
export const TEMPERATURE = 0
