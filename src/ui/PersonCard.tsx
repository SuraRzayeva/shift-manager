import { Animated, Pressable, StyleSheet, Text, View } from 'react-native'
import { Chevron } from './Chevron'
import { usePressScale } from './motion'
import { StatusPill } from './StatusPill'
import { color, radius, shadow, space, text } from './tokens'
import type { Tone } from './tone'

export type PersonCardProps = {
  name: string
  /** 'Plans the week' or '6 shifts a week' */
  meta: string
  statusLabel: string
  statusGlyph?: string
  statusTone: Tone
  onPress: () => void
}

/**
 * The way into each of the demo's four users, and the first thing anyone sees.
 *
 * The whole card springs inward on touch rather than just dimming, which is what makes it
 * read as a physical control. Sized so all four fit one screen — the launch screen is a
 * chooser, and having to scroll to find yourself on it would be absurd.
 */
export function PersonCard({
  name,
  meta,
  statusLabel,
  statusGlyph,
  statusTone,
  onPress,
}: PersonCardProps) {
  const initial = name.trim().charAt(0).toUpperCase()
  const { scale, onPressIn, onPressOut } = usePressScale(0.975)

  return (
    <Pressable
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${meta}, ${statusLabel}`}
    >
      <Animated.View style={[styles.card, shadow.card, { transform: [{ scale }] }]}>
        {/* Identity, not state — the pill carries the state. Colouring the avatar by status
            made every card the same colour whenever the whole team was in one state. */}
        <View style={styles.avatar}>
          <Text style={styles.initial}>{initial}</Text>
        </View>

        <View style={styles.copy}>
          <Text style={styles.name}>{name}</Text>
          <Text style={styles.meta}>{meta}</Text>
          <View style={styles.pillRow}>
            <StatusPill label={statusLabel} tone={statusTone} glyph={statusGlyph} />
          </View>
        </View>

        <Chevron direction="right" size={9} color={color.muted} />
      </Animated.View>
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
})
