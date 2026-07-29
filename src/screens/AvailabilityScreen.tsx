import { StyleSheet, Text, View } from 'react-native'
import type { Availability, SlotId, SlotPref } from '../domain/types'
import { DEADLINE_LABEL, WEEK_LABEL, slotPartLabel, slotsByDay } from '../domain/week'
import {
  PrimaryButton,
  Screen,
  StatusPill,
  WeekGrid,
  color,
  prefGlyph,
  prefLabel,
  space,
  text,
  type WeekGridRow,
} from '../ui'

type Props = {
  draft: Availability
  onCycle: (slotId: SlotId) => void
  onSetDay: (slots: SlotId[], pref: SlotPref) => void
  onClearAll: () => void
  onConfirm: () => void
  onBack: () => void
}

/**
 * The whole capture surface (#38): tap the sessions you can work, save. Nothing is stored
 * until Save, so the grid is always a live draft the employee can back out of (#3).
 */
export function AvailabilityScreen({
  draft,
  onCycle,
  onSetDay,
  onClearAll,
  onConfirm,
  onBack,
}: Props) {
  const rows: WeekGridRow[] = slotsByDay().map(({ day, label, slots }) => ({
    key: day,
    label,
    // Tapping the day name sets both its sessions — the fastest way through a week.
    onLabelPress: () => {
      const anyOff = slots.some((slotId) => draft.slots[slotId] === 'unavailable')
      onSetDay(slots, anyOff ? 'available' : 'unavailable')
    },
    cells: slots.map((slotId) => {
      const pref = draft.slots[slotId]
      return {
        key: slotId,
        title: slotPartLabel(slotId),
        value: prefLabel[pref],
        glyph: prefGlyph[pref],
        tone: pref,
        onPress: () => onCycle(slotId),
      }
    }),
  }))

  const chosen = Object.values(draft.slots).filter((p) => p !== 'unavailable').length

  return (
    <Screen
      title="When can you work?"
      subtitle={`${WEEK_LABEL} · ${DEADLINE_LABEL}`}
      badge={
        <StatusPill
          label={chosen === 0 ? 'Nothing picked yet' : `${chosen} of 14 picked`}
          tone={chosen === 0 ? 'submitted' : 'covered'}
        />
      }
      onBack={onBack}
      footer={
        <PrimaryButton
          label={chosen === 0 ? 'Pick at least one slot' : `Save ${chosen} slots`}
          onPress={onConfirm}
          disabled={chosen === 0}
        />
      }
    >
      <View style={styles.hintRow}>
        <Text style={styles.hint}>
          Tap once for “Can”, again for “Prefer”. Tap a day to set both.
        </Text>
        <Text
          style={chosen === 0 ? styles.clearInert : styles.clear}
          onPress={chosen === 0 ? undefined : onClearAll}
          accessibilityRole="button"
          accessibilityState={{ disabled: chosen === 0 }}
        >
          Clear all
        </Text>
      </View>

      <WeekGrid rows={rows} />
    </Screen>
  )
}

const styles = StyleSheet.create({
  hintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    paddingVertical: space.xs,
  },
  hint: { ...text.label, color: color.muted, flex: 1 },
  // Fixed width so the hint's line wrapping never depends on this being present.
  clear: { ...text.label, color: color.accent, width: 62, textAlign: 'right' },
  clearInert: { ...text.label, color: color.line, width: 62, textAlign: 'right' },
})
