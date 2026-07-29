import { StyleSheet, Text, View } from 'react-native'
import { color, space, text } from '../ui'

/** Shown until loadState() resolves. No spinner needed at this size. */
export function LoadingScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Shifts</Text>
      <Text style={styles.subtitle}>Loading…</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: color.canvas,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
  },
  title: { ...text.largeTitle, color: color.ink },
  subtitle: { ...text.body, color: color.muted },
})
