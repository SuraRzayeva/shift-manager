import { useCallback, useEffect, useRef } from 'react'
import { Animated, Easing } from 'react-native'

/**
 * Motion tokens. Short by design — this is feedback, not choreography. Anything slower
 * than ~250ms on a tap starts to feel like lag rather than polish.
 */
export const motion = { fast: 120, base: 200 } as const

/**
 * Press feedback that springs rather than snapping.
 *
 * `Pressable`'s own `pressed` flag flips instantly, which reads as a flicker on a large
 * surface like a card. A spring gives the surface weight.
 *
 * Native driver throughout: these run on the UI thread, so they stay smooth even while
 * JS is busy re-allocating a roster.
 */
export function usePressScale(pressedScale = 0.97) {
  const scale = useRef(new Animated.Value(1)).current

  const onPressIn = useCallback(() => {
    Animated.spring(scale, {
      toValue: pressedScale,
      useNativeDriver: true,
      speed: 50,
      bounciness: 0,
    }).start()
  }, [scale, pressedScale])

  const onPressOut = useCallback(() => {
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 30,
      bounciness: 10,
    }).start()
  }, [scale])

  return { scale, onPressIn, onPressOut }
}

/** Fade-and-rise on mount, so moving between screens reads as a transition, not a cut. */
export function useEnterTransition() {
  const progress = useRef(new Animated.Value(0)).current

  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration: motion.base,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start()
  }, [progress])

  return progress
}

/**
 * A one-shot pulse whenever `key` changes — used on availability chips so a tap has a
 * visible consequence beyond the colour swap. Skips the first render, so a screen does not
 * open with fourteen cells pulsing at once.
 */
export function useChangePulse(key: string) {
  const scale = useRef(new Animated.Value(1)).current
  const first = useRef(true)

  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    Animated.sequence([
      Animated.timing(scale, {
        toValue: 1.04,
        duration: motion.fast / 2,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 30, bounciness: 12 }),
    ]).start()
  }, [key, scale])

  return scale
}

/**
 * A slow breathing loop for skeleton placeholders. Runs on the native driver and never
 * settles, so it must only be mounted while the placeholder is on screen.
 */
export function useSkeletonPulse() {
  const opacity = useRef(new Animated.Value(0.5)).current

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 850,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.5,
          duration: 850,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [opacity])

  return opacity
}
