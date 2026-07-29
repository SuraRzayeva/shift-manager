import { StyleSheet, View } from 'react-native'
import { color as tokenColor } from './tokens'

export type ChevronProps = {
  direction: 'left' | 'right'
  /** Length of each arm. */
  size?: number
  color?: string
  weight?: number
}

/**
 * A chevron drawn from two borders rather than taken from a font.
 *
 * The Unicode guillemets (`‹` `›`) are small by design, so reaching a usable size meant
 * scaling them ~1.7×, which clipped them and made them read as a fat slash. Two rotated
 * borders give exact size, exact stroke weight and exact alignment — which is what the
 * glyph approach could not.
 *
 * The same reasoning applies to any purely geometric icon: draw it, do not scale it out of
 * a typeface.
 */
export function Chevron({
  direction,
  size = 9,
  color = tokenColor.muted,
  weight = 2,
}: ChevronProps) {
  return (
    <View style={[styles.box, { width: size + weight * 2, height: size + weight * 2 }]}>
      <View
        style={[
          { width: size, height: size, borderColor: color },
          direction === 'left'
            ? { borderLeftWidth: weight, borderBottomWidth: weight }
            : { borderRightWidth: weight, borderTopWidth: weight },
          styles.rotated,
        ]}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
  rotated: { transform: [{ rotate: '45deg' }] },
})
