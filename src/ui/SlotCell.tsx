import { Pressable, StyleSheet, Text, View } from 'react-native'
import { color, hitTargetLg, radiusSm, space, text } from './tokens'
import { toneStyle, type Tone } from './tone'

export type SlotCellProps = {
  /** 'Morning' / 'Evening' — the day is on the row, not repeated in every cell. */
  title: string
  /** The word that carries the state: "Can't" / 'Can' / 'Prefer', or '2 of 2'. */
  value: string
  tone: Tone
  /** A tick or star reinforcing the word. Optional. */
  glyph?: string
  /** A smaller second line — used by the manager grid to carry the count under the names. */
  detail?: string
  /** Omit to render a read-only cell. */
  onPress?: () => void
  /** A confirmed shift the employee cannot edit — decline it to change. */
  locked?: boolean
}

/**
 * One session in a week grid — the most-tapped control in the app, so it is the largest.
 *
 * `hitTargetLg` rather than the 48pt minimum: this is a scanning-and-tapping surface where
 * people set fourteen values in a row, and the extra height is what makes that fast.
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
}: SlotCellProps) {
  const style = toneStyle[tone]
  const label = locked ? `${value} · locked` : value
  const interactive = onPress !== undefined && !locked
  const selected = tone === 'available' || tone === 'preferred'

  const face = (pressed: boolean) => (
    <View
      style={[
        styles.cell,
        { backgroundColor: style.tint },
        selected ? { borderColor: style.ink } : styles.unselectedBorder,
        pressed ? styles.pressed : null,
      ]}
    >
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
      <Text style={[styles.value, { color: style.ink }]} numberOfLines={1}>
        {glyph === undefined || glyph === '' ? label : `${glyph} ${label}`}
      </Text>
      {detail === undefined ? null : (
        <Text style={styles.detail} numberOfLines={1}>
          {detail}
        </Text>
      )}
    </View>
  )

  if (!interactive) {
    return (
      <View accessible accessibilityLabel={`${title}, ${label}`}>
        {face(false)}
      </View>
    )
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${title}, ${label}`}
      style={({ pressed }) => (pressed ? styles.pressWrap : undefined)}
    >
      {({ pressed }) => face(pressed)}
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
  unselectedBorder: { borderColor: color.line },
  title: { ...text.label, color: color.muted },
  value: { ...text.callout },
  detail: { ...text.caption, color: color.muted, textTransform: 'none' },
  pressed: { opacity: 0.75 },
  pressWrap: { transform: [{ scale: 0.97 }] },
})
