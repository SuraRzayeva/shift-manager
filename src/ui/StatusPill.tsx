import { StyleSheet, Text, View } from 'react-native'
import { color, radius, space, text } from './tokens'
import { toneColor, type Tone } from './tone'

/**
 * A small state badge: 'Draft', 'Awaiting replies', '2 of 3 submitted'.
 *
 * The label always states the condition in words, so the fill is reinforcement rather
 * than the only signal. Not interactive, so the 48pt rule does not apply.
 */
export function StatusPill({ label, tone }: { label: string; tone: Tone }) {
  return (
    <View style={[styles.pill, { backgroundColor: toneColor[tone] }]}>
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    borderRadius: radius,
    paddingHorizontal: space.sm,
    paddingVertical: space.xs,
  },
  label: {
    ...text.label,
    color: color.surface,
  },
})
