import { StyleSheet, Text, View } from 'react-native'
import { Icon } from './Icon'
import { radiusPill, space, text } from './tokens'
import { toneStyle, type Tone } from './tone'

/**
 * A small state badge: 'Draft', 'Awaiting replies', '2 of 3 in'.
 *
 * The label always states the condition in words, so the glyph is reinforcement rather
 * than the only signal. Tinted surface with strong text rather than a saturated fill —
 * brighter, and it clears AA at this size, which white-on-amber did not.
 */
export function StatusPill({
  label,
  tone,
  glyph,
}: {
  label: string
  tone: Tone
  glyph?: string
}) {
  const style = toneStyle[tone]

  return (
    <View style={[styles.pill, { backgroundColor: style.tint }]}>
      {glyph === undefined ? null : <Icon glyph={glyph} size="md" color={style.ink} />}
      <Text style={[styles.label, { color: style.ink }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs + 2,
    alignSelf: 'flex-start',
    borderRadius: radiusPill,
    paddingHorizontal: space.sm + space.xs,
    paddingVertical: space.xs + 2,
  },
  label: { ...text.label },
})
