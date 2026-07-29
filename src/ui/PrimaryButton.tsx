import { Pressable, StyleSheet, Text, View } from 'react-native'
import { color, radius, shadow, space, text } from './tokens'

export type PrimaryButtonProps = {
  label: string
  onPress: () => void
  disabled?: boolean
  /**
   * 'primary' is the accent-filled call to action, 'quiet' the outlined secondary, and
   * 'plain' a text-only tertiary for things like "or type it instead".
   */
  variant?: 'primary' | 'quiet' | 'plain'
}

/** Comfortably above the 48pt minimum, because these are the actions that matter. */
export function PrimaryButton({
  label,
  onPress,
  disabled = false,
  variant = 'primary',
}: PrimaryButtonProps) {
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
          variant === 'primary' ? [styles.primary, shadow.card] : null,
          variant === 'quiet' ? styles.quiet : null,
          variant === 'plain' ? styles.plain : null,
          disabled ? styles.disabled : null,
        ]}
      >
        <Text
          style={[
            styles.label,
            variant === 'primary' ? styles.primaryLabel : styles.tintedLabel,
          ]}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  button: {
    minHeight: 56,
    borderRadius: radius,
    paddingHorizontal: space.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: { backgroundColor: color.accent },
  quiet: { backgroundColor: color.surface, borderWidth: 1, borderColor: color.line },
  plain: { backgroundColor: 'transparent', minHeight: 48 },
  disabled: { opacity: 0.35 },
  label: { ...text.callout, fontSize: 17 },
  primaryLabel: { color: color.surface },
  tintedLabel: { color: color.accent },
  pressed: { opacity: 0.65, transform: [{ scale: 0.98 }] },
})
