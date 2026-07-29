import type { ReactNode } from 'react'
import {
  Animated,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { Chevron } from './Chevron'
import { Icon } from './Icon'
import { useEnterTransition } from './motion'
import { icon } from './icons'
import { color, space, text } from './tokens'

type Props = {
  /** Large iOS-style page title. */
  title?: string
  subtitle?: string
  /** A glyph before the subtitle, sized independently of it. */
  subtitleGlyph?: string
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
  subtitleGlyph,
  badge,
  onBack,
  backLabel = 'Back',
  children,
  footer,
}: Props) {
  // A fade-and-rise on mount, so moving between screens reads as a transition rather than
  // a cut. There is no router here, so this is the only thing standing in for one.
  const enter = useEnterTransition()
  const rise = enter.interpolate({ inputRange: [0, 1], outputRange: [10, 0] })

  return (
    <SafeAreaView style={styles.safe}>
      <Animated.View style={[styles.fill, { opacity: enter, transform: [{ translateY: rise }] }]}>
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
            <Chevron direction="left" size={10} weight={2.5} color={color.accent} />
            <Text style={styles.backLabel}>{backLabel}</Text>
          </Pressable>
        )}

        {title === undefined ? null : (
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            {subtitle === undefined ? null : (
              <View style={styles.subtitleRow}>
                {subtitleGlyph === undefined ? null : (
                  <Icon glyph={subtitleGlyph} size="md" color={color.muted} />
                )}
                <Text style={styles.subtitle}>{subtitle}</Text>
              </View>
            )}
            {badge}
          </View>
        )}
        {children}
      </ScrollView>
      </Animated.View>
      {footer === undefined ? null : <View style={styles.footer}>{footer}</View>}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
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
    gap: space.xs + 1,
    marginBottom: -space.sm,
  },
  backPressed: { opacity: 0.5 },
  backLabel: { ...text.body, color: color.accent },
  header: {
    gap: space.sm,
    paddingTop: space.xs,
    paddingBottom: space.xs,
  },
  title: { ...text.largeTitle, color: color.ink },
  subtitleRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2 },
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
