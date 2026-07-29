import { Animated, StyleSheet, View } from 'react-native'
import { useSkeletonPulse } from './motion'
import { color, radiusSm, space } from './tokens'

/**
 * An *illustration* of the week grid, not a replica of it.
 *
 * The first version mirrored the real grid exactly — seven full-height rows — and people
 * tried to tap it, then never reached the button below. So this is deliberately unusable:
 * three short rows, chips at half the real tap height, no borders, and two chips tinted to
 * hint at what picking looks like. It says "a grid goes here" without pretending to be one.
 */
export function WeekSkeleton() {
  const opacity = useSkeletonPulse()

  return (
    <Animated.View
      style={[styles.grid, { opacity }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
    >
      {[0, 1, 2].map((row) => (
        <View key={row} style={styles.row}>
          <View style={styles.dayBar} />
          <View style={[styles.chip, row === 0 ? styles.chipPicked : null]} />
          <View style={[styles.chip, row === 1 ? styles.chipPicked : null]} />
        </View>
      ))}
    </Animated.View>
  )
}

const CHIP = 26

const styles = StyleSheet.create({
  grid: { gap: space.sm, paddingVertical: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dayBar: { width: 26, height: 10, borderRadius: 999, backgroundColor: color.line },
  chip: { flex: 1, height: CHIP, borderRadius: radiusSm, backgroundColor: color.neutralTint },
  chipPicked: { backgroundColor: color.availableTint },
})
