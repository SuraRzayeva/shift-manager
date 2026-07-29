import { StyleSheet, Text, View } from 'react-native'
import { iconSize } from './tokens'

export type IconProps = {
  /** A glyph from `icons.ts`. */
  glyph: string
  size?: keyof typeof iconSize
  color?: string
}

/**
 * A glyph rendered in a fixed square box.
 *
 * Two problems this solves, both learned the hard way:
 *
 * 1. **Alignment.** A bare `<Text>` glyph sits wherever its font metrics put it, which
 *    differs per Unicode block — so icons drifted above or below the text beside them.
 *    Centring inside a fixed box makes alignment a layout property instead, and flexbox
 *    centres a View predictably where it cannot centre a glyph.
 * 2. **Optical size.** Glyphs from different blocks have wildly different ink coverage at
 *    the same point size: `★` reads far heavier than `◷`. OPTICAL_SCALE evens them out so
 *    the set looks like one family rather than a ransom note.
 */
const OPTICAL_SCALE: Record<string, number> = {
  '✓': 1.0,
  '✕': 0.9,
  '★': 0.88,
  '◷': 1.0,
  '✆': 1.1,
  '⚠︎': 0.95,
}

export function Icon({ glyph, size = 'sm', color }: IconProps) {
  const box = iconSize[size]
  const fontSize = Math.round(box * (OPTICAL_SCALE[glyph] ?? 1))
  // lineHeight must never be below fontSize or the glyph is clipped — the chevrons scale
  // above 1.0 and were losing their tips. The box still owns the layout; the glyph is free
  // to overflow it and stay centred.
  const lineHeight = Math.max(box, fontSize + 2)

  return (
    <View style={[styles.box, { width: box, height: box }]}>
      <Text
        allowFontScaling={false}
        style={[styles.glyph, { fontSize, lineHeight }, color === undefined ? null : { color }]}
      >
        {glyph}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
  glyph: { textAlign: 'center' },
})
