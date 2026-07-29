import { StyleSheet, Text, View } from 'react-native'
import { radiusPill, space, text } from './tokens'
import { toneStyle, type Tone } from './tone'

/**
 * A small state badge: 'Draft', 'Awaiting replies', '2 of 3 submitted'.
 *
 * Tinted surface with strong text rather than a saturated fill — brighter, and it clears
 * AA at this size, which white-on-amber did not.
 */
export function StatusPill({ label, tone }: { label: string; tone: Tone }) {
  const style = toneStyle[tone]

  return (
    <View style={[styles.pill, { backgroundColor: style.tint }]}>
      <Text style={[styles.label, { color: style.ink }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    borderRadius: radiusPill,
    paddingHorizontal: space.sm + space.xs,
    paddingVertical: space.xs + 2,
  },
  label: { ...text.label },
})
