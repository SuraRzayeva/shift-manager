import { StyleSheet, View } from 'react-native'
import { SlotCell, type SlotCellProps } from './SlotCell'
import { space } from './tokens'

export type WeekGridCell = SlotCellProps & { key: string }

/**
 * Lays cells out two per row. Given slots in day-major order (morning then evening), that
 * puts one day on each row without the grid needing to know what a weekday is.
 *
 * It does not scroll itself — the screen owns that, because fourteen cells at the minimum
 * tap target exceed a phone screen and cells are never shrunk to fit (#8.2).
 */
export function WeekGrid({ cells }: { cells: WeekGridCell[] }) {
  const rows: WeekGridCell[][] = []
  for (let i = 0; i < cells.length; i += 2) rows.push(cells.slice(i, i + 2))

  return (
    <View style={styles.grid}>
      {rows.map((row, index) => (
        <View key={row[0]?.key ?? `row-${index}`} style={styles.row}>
          {row.map(({ key, ...cell }) => (
            <View key={key} style={styles.slot}>
              <SlotCell {...cell} />
            </View>
          ))}
          {row.length === 1 ? <View style={styles.slot} /> : null}
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  grid: {
    gap: space.sm,
  },
  row: {
    flexDirection: 'row',
    gap: space.sm,
  },
  slot: {
    flex: 1,
  },
})
