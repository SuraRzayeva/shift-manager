import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { color, radius, shadow, space, text } from './tokens'

/** A titled surface that sits above the canvas. The one grouping primitive screens use. */
export function Card({ title, children }: { title?: string; children?: ReactNode }) {
  return (
    <View style={[styles.card, shadow.card]}>
      {title === undefined ? null : <Text style={styles.title}>{title}</Text>}
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: color.surface,
    borderRadius: radius,
    padding: space.md,
    gap: space.sm + space.xs,
  },
  title: {
    ...text.caption,
    color: color.muted,
    textTransform: 'uppercase',
  },
})
