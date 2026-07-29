import type { ReactNode } from 'react'
import {
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { icon } from './icons'
import { color, space, text } from './tokens'

type Props = {
  /** Large iOS-style page title. */
  title?: string
  subtitle?: string
  /** Rendered under the subtitle, before the body — for a status pill. */
  badge?: ReactNode
  /** Renders a back chevron top-left. Omit on the root screen. */
  onBack?: () => void
  backLabel?: string
  children: ReactNode
  /** Pinned above the safe area, for the primary action. */
  footer?: ReactNode
}

/**
 * The page frame: safe area, bright canvas, a large title, a scrolling body and an
 * optional pinned footer.
 *
 * Back is a chevron top-left rather than a footer button — it is a navigation affordance,
 * not an action, and the footer is reserved for the thing the screen is actually for.
 *
 * Uses React Native's own `SafeAreaView`, which is marked deprecated in 0.86 in favour of
 * `react-native-safe-area-context`. That package is not installed, and #33 commits this
 * prototype to adding no dependencies — so the built-in is the right trade for now. It
 * applies insets on iOS only, hence the Android status-bar padding below.
 */
export function Screen({
  title,
  subtitle,
  badge,
  onBack,
  backLabel = 'Back',
  children,
  footer,
}: Props) {
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        {onBack === undefined ? null : (
          <Pressable
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel={backLabel}
            hitSlop={16}
            style={({ pressed }) => [styles.back, pressed ? styles.backPressed : null]}
          >
            <Text style={styles.chevron}>{icon.chevronLeft}</Text>
            <Text style={styles.backLabel}>{backLabel}</Text>
          </Pressable>
        )}

        {title === undefined ? null : (
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            {subtitle === undefined ? null : <Text style={styles.subtitle}>{subtitle}</Text>}
            {badge}
          </View>
        )}
        {children}
      </ScrollView>
      {footer === undefined ? null : <View style={styles.footer}>{footer}</View>}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: color.canvas,
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight ?? 0 : 0,
  },
  body: {
    paddingHorizontal: space.md,
    paddingTop: space.sm,
    paddingBottom: space.lg,
    gap: space.lg,
  },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: space.xs,
    marginBottom: -space.sm,
  },
  backPressed: { opacity: 0.5 },
  chevron: { fontSize: 30, lineHeight: 32, color: color.accent, marginTop: -3 },
  backLabel: { ...text.body, color: color.accent },
  header: {
    gap: space.sm,
    paddingTop: space.xs,
    paddingBottom: space.xs,
  },
  title: { ...text.largeTitle, color: color.ink },
  subtitle: { ...text.body, color: color.muted },
  footer: {
    paddingHorizontal: space.md,
    paddingTop: space.md,
    paddingBottom: space.sm,
    gap: space.sm,
    backgroundColor: color.canvas,
    borderTopWidth: 1,
    borderTopColor: color.line,
  },
})
