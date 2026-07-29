import { Pressable, StyleSheet, Text, View } from 'react-native'
import { StatusPill } from './StatusPill'
import { icon } from './icons'
import { color, radius, shadow, space, text } from './tokens'
import type { Tone } from './tone'

export type PersonCardProps = {
  name: string
  /** 'Plans the week' or '6 shifts a week' */
  meta: string
  statusLabel: string
  statusTone: Tone
  onPress: () => void
}

/**
 * The way into each of the demo's four users, and the first thing anyone sees. Obviously
 * pressable, and it responds: the whole card sinks on touch rather than just dimming,
 * which is what makes it read as a physical control.
 *
 * Sized so all four fit one screen without scrolling — the launch screen is a chooser, and
 * having to scroll to find yourself on it is absurd.
 */
export function PersonCard({ name, meta, statusLabel, statusTone, onPress }: PersonCardProps) {
  const initial = name.trim().charAt(0).toUpperCase()

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${meta}, ${statusLabel}`}
      style={({ pressed }) => [styles.card, pressed ? styles.cardPressed : shadow.card]}
    >
      {/* Identity, not state — the pill carries the state. Colouring the avatar by status
          made every card the same colour whenever the whole team was in one state. */}
      <View style={styles.avatar}>
        <Text style={styles.initial}>{initial}</Text>
      </View>

      <View style={styles.copy}>
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.meta}>{meta}</Text>
        <View style={styles.pillRow}>
          <StatusPill label={statusLabel} tone={statusTone} />
        </View>
      </View>

      <Text style={styles.chevron}>{icon.chevronRight}</Text>
    </Pressable>
  )
}

const AVATAR = 46

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: color.surface,
    borderRadius: radius,
    paddingVertical: space.md,
    paddingHorizontal: space.md,
    minHeight: 92,
  },
  cardPressed: {
    ...shadow.pressed,
    transform: [{ scale: 0.98 }],
    backgroundColor: color.canvas,
  },
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
    backgroundColor: color.accentTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: { ...text.headline, color: color.accent },
  copy: { flex: 1, gap: 2, alignItems: 'flex-start' },
  name: { ...text.headline, color: color.ink },
  meta: { ...text.label, color: color.muted },
  // The status label is a separate fact from the name and role, so it gets clear air.
  pillRow: { paddingTop: space.sm },
  chevron: { fontSize: 28, color: color.muted },
})
