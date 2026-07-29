import { Pressable, StyleSheet, Text, View } from 'react-native'
import { SlotCell, type SlotCellProps } from './SlotCell'
import { color, hitTargetLg, radiusSm, space, text } from './tokens'

export type WeekGridCell = SlotCellProps & { key: string }

export type WeekGridRow = {
  key: string
  /** 'Mon' — stated once per row rather than repeated in every cell. */
  label: string
  /** Optional: tap the day name to set the whole day at once. */
  onLabelPress?: () => void
  cells: WeekGridCell[]
}

/**
 * One row per day, day name on the left, sessions across.
 *
 * Naming the day once removes fourteen redundant labels and turns the grid into something
 * you scan down rather than read. It does not scroll itself — the screen owns that,
 * because seven rows at `hitTargetLg` exceed a phone screen and cells are never shrunk to
 * fit (#8.2).
 */
export function WeekGrid({ rows }: { rows: WeekGridRow[] }) {
  return (
    <View style={styles.grid}>
      {rows.map((row) => (
        <View key={row.key} style={styles.row}>
          {row.onLabelPress === undefined ? (
            <View style={styles.dayColumn}>
              <Text style={styles.day}>{row.label}</Text>
            </View>
          ) : (
            <Pressable
              onPress={row.onLabelPress}
              accessibilityRole="button"
              accessibilityLabel={`Set the whole of ${row.label}`}
              style={({ pressed }) => [styles.dayColumn, pressed ? styles.dayPressed : null]}
            >
              <Text style={styles.day}>{row.label}</Text>
            </Pressable>
          )}

          {row.cells.map(({ key, ...cell }) => (
            <View key={key} style={styles.slot}>
              <SlotCell {...cell} />
            </View>
          ))}
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  grid: { gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'stretch', gap: space.sm },
  dayColumn: {
    width: 52,
    minHeight: hitTargetLg,
    borderRadius: radiusSm,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  dayPressed: { backgroundColor: color.canvas },
  day: { ...text.headline, color: color.ink },
  slot: { flex: 1 },
})
