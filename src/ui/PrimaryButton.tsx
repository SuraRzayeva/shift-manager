import { Animated, Pressable, StyleSheet, Text } from 'react-native'
import { Icon } from './Icon'
import { usePressScale } from './motion'
import { color, radius, shadow, space, text } from './tokens'

export type PrimaryButtonProps = {
  label: string
  onPress: () => void
  disabled?: boolean
  /** A glyph before the label, sized independently of it. */
  glyph?: string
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
  glyph,
  variant = 'primary',
}: PrimaryButtonProps) {
  const { scale, onPressIn, onPressOut } = usePressScale(0.98)

  return (
    <Pressable
      onPress={onPress}
      onPressIn={disabled ? undefined : onPressIn}
      onPressOut={disabled ? undefined : onPressOut}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityLabel={label}
    >
      <Animated.View
        style={[
          styles.button,
          variant === 'primary' ? [styles.primary, shadow.card] : null,
          variant === 'quiet' ? styles.quiet : null,
          variant === 'plain' ? styles.plain : null,
          disabled ? styles.disabled : null,
          { transform: [{ scale }] },
        ]}
      >
        {glyph === undefined ? null : (
          <Icon
            glyph={glyph}
            size="md"
            color={variant === 'primary' ? color.surface : color.accent}
          />
        )}
        <Text
          style={[
            styles.label,
            variant === 'primary' ? styles.primaryLabel : styles.tintedLabel,
          ]}
        >
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  button: {
    minHeight: 56,
    borderRadius: radius,
    paddingHorizontal: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  primary: { backgroundColor: color.accent },
  quiet: { backgroundColor: color.surface, borderWidth: 1, borderColor: color.line },
  plain: { backgroundColor: 'transparent', minHeight: 48 },
  disabled: { opacity: 0.35 },
  label: { ...text.callout, fontSize: 17 },
  primaryLabel: { color: color.surface },
  tintedLabel: { color: color.accent },
})
