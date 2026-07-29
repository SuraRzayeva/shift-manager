import { Pressable, StyleSheet, Text, View } from 'react-native'
import { color, hitTarget, radius, space, text } from './tokens'
import { toneColor, type Tone } from './tone'

export type SlotCellProps = {
  /** 'Mon morning' */
  title: string
  /** The word that carries the state: "Can't" / 'Can' / 'Prefer', or '2 of 2' / '1 of 2'. */
  value: string
  tone: Tone
  /** Omit to render a read-only cell. */
  onPress?: () => void
  /** A confirmed shift the employee cannot edit — decline it to change. */
  locked?: boolean
}

/**
 * One slot in a week grid, used for both the employee's availability and the manager's
 * coverage. State is never colour alone: the fill and the word always agree (#8.2).
 *
 * At least `hitTarget` tall whenever it is pressable, which is what makes fourteen of
 * these seven rows of two and forces the grid to scroll rather than compress.
 */
export function SlotCell({ title, value, tone, onPress, locked = false }: SlotCellProps) {
  const label = locked ? `${value} · locked` : value
  const interactive = onPress !== undefined && !locked

  const face = (
    <View style={[styles.cell, { backgroundColor: toneColor[tone] }]}>
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
      <Text style={styles.value} numberOfLines={1}>
        {label}
      </Text>
    </View>
  )

  if (!interactive) {
    return (
      <View accessible accessibilityLabel={`${title}, ${label}`}>
        {face}
      </View>
    )
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${label}`}
      style={({ pressed }) => (pressed ? styles.pressed : undefined)}
    >
      {face}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  cell: {
    minHeight: hitTarget,
    borderRadius: radius,
    paddingHorizontal: space.sm,
    paddingVertical: space.sm,
    justifyContent: 'center',
  },
  title: {
    ...text.label,
    color: color.surface,
  },
  value: {
    ...text.body,
    fontWeight: '700',
    color: color.surface,
  },
  pressed: {
    opacity: 0.7,
  },
})
