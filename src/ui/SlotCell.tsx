import { Animated, Pressable, StyleSheet, Text, View } from 'react-native'
import { Icon } from './Icon'
import { useChangePulse, usePressScale } from './motion'
import { color, hitTargetLg, radiusSm, space, text } from './tokens'
import { toneStyle, type Tone } from './tone'

export type SlotCellProps = {
  /** 'Morning' / 'Evening' — the day is on the row, not repeated in every cell. */
  title: string
  /** The word that carries the state: "Can't" / 'Can' / 'Prefer', or a list of names. */
  value: string
  tone: Tone
  /** A tick or star reinforcing the state word. */
  glyph?: string
  /** A smaller second line — the manager grid uses it for the count when short. */
  detail?: string
  /** Omit to render a read-only cell. */
  onPress?: () => void
  /** A confirmed shift the employee cannot edit — decline it to change. */
  locked?: boolean
  /**
   * Recede into the background. Used where a chip is context rather than the subject —
   * an employee's own availability sitting behind the shifts they were actually given.
   */
  passive?: boolean
}

/**
 * One session in a week grid — the most-tapped control in the app, so it is the largest.
 *
 * State is never colour alone — the tint, the word and the glyph all agree (#8.2).
 */
export function SlotCell({
  title,
  value,
  tone,
  glyph,
  detail,
  onPress,
  locked = false,
  passive = false,
}: SlotCellProps) {
  const style = toneStyle[tone]
  const label = locked ? `${value} · locked` : value
  const interactive = onPress !== undefined && !locked
  const selected = tone === 'available' || tone === 'preferred'

  const { scale, onPressIn, onPressOut } = usePressScale(0.96)
  // A tap should have a visible consequence beyond the colour swap, which is easy to miss
  // when the tints are this soft.
  const pulse = useChangePulse(`${tone}:${value}`)

  const face = (
    <Animated.View
      style={[
        styles.cell,
        { backgroundColor: style.tint },
        selected ? { borderColor: style.ink } : styles.unselectedBorder,
        passive ? styles.passive : null,
        { transform: [{ scale: interactive ? Animated.multiply(scale, pulse) : pulse }] },
      ]}
    >
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>

      <View style={styles.line}>
        {glyph === undefined || glyph === '' ? null : (
          <Icon glyph={glyph} size="lg" color={style.ink} />
        )}
        <Text style={[styles.value, { color: style.ink }]} numberOfLines={1}>
          {label}
        </Text>
      </View>

      {detail === undefined ? null : (
        <Text style={styles.detail} numberOfLines={1}>
          {detail}
        </Text>
      )}
    </Animated.View>
  )

  const accessibilityLabel = `${title}, ${label}`

  if (!interactive) {
    return (
      <View accessible accessibilityLabel={accessibilityLabel}>
        {face}
      </View>
    )
  }

  return (
    <Pressable
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={accessibilityLabel}
    >
      {face}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  cell: {
    minHeight: hitTargetLg,
    borderRadius: radiusSm,
    borderWidth: 1.5,
    paddingHorizontal: space.sm + space.xs,
    paddingVertical: space.xs + 2,
    justifyContent: 'center',
  },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 1 },
  unselectedBorder: { borderColor: color.line },
  passive: { opacity: 0.5 },
  title: { ...text.label, color: color.muted },
  value: { ...text.callout },
  detail: { ...text.caption, color: color.muted, textTransform: 'none' },
})
