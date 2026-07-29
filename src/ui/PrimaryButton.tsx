import { Pressable, StyleSheet, Text, View } from 'react-native'
import { color, hitTarget, radius, space, text } from './tokens'

export type PrimaryButtonProps = {
  label: string
  onPress: () => void
  disabled?: boolean
  /** 'quiet' is the outlined form, for secondary actions on the same screen. */
  variant?: 'primary' | 'quiet'
}

/** At least `hitTarget` tall, per the design rules. */
export function PrimaryButton({
  label,
  onPress,
  disabled = false,
  variant = 'primary',
}: PrimaryButtonProps) {
  const quiet = variant === 'quiet'

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityLabel={label}
      style={({ pressed }) => (pressed && !disabled ? styles.pressed : undefined)}
    >
      <View
        style={[
          styles.button,
          quiet ? styles.quiet : styles.filled,
          disabled ? styles.disabled : undefined,
        ]}
      >
        <Text style={[styles.label, quiet ? styles.quietLabel : styles.filledLabel]}>
          {label}
        </Text>
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  button: {
    minHeight: hitTarget,
    borderRadius: radius,
    paddingHorizontal: space.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filled: {
    backgroundColor: color.ink,
  },
  quiet: {
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
  },
  disabled: {
    opacity: 0.4,
  },
  label: {
    ...text.body,
    fontWeight: '700',
  },
  filledLabel: {
    color: color.surface,
  },
  quietLabel: {
    color: color.ink,
  },
  pressed: {
    opacity: 0.7,
  },
})
