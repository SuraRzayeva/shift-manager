import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { color, radius, space, text } from './tokens'

/** A titled surface. The one grouping primitive the screens use. */
export function Card({ title, children }: { title?: string; children?: ReactNode }) {
  return (
    <View style={styles.card}>
      {title === undefined ? null : <Text style={styles.title}>{title}</Text>}
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: color.surface,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: color.line,
    padding: space.md,
    gap: space.sm,
  },
  title: {
    ...text.label,
    color: color.muted,
  },
})
