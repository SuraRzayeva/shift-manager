import { StyleSheet, Text, View } from 'react-native'
import type { Availability, SlotId, SlotPref } from '../domain/types'
import { DEADLINE_LABEL, WEEK_LABEL, slotPartLabel, slotsByDay } from '../domain/week'
import {
  Icon,
  PrimaryButton,
  Screen,
  StatusPill,
  WeekGrid,
  color,
  icon,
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
      subtitleGlyph={icon.waiting}
      badge={
        <StatusPill
          label={chosen === 0 ? 'Nothing picked' : `${chosen} of 14`}
          glyph={chosen === 0 ? icon.waiting : icon.can}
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
        <View style={styles.legend}>
          <Icon glyph={icon.can} size="md" color={color.available} />
          <Text style={styles.hint}>Can</Text>
          <Icon glyph={icon.prefer} size="md" color={color.preferred} />
          <Text style={styles.hint}>Prefer</Text>
          <Text style={styles.hint}>· tap a day for both</Text>
        </View>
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
  legend: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2, flex: 1 },
  hint: { ...text.label, color: color.muted },
  // Fixed width so the hint's line wrapping never depends on this being present.
  clear: { ...text.label, color: color.accent, width: 62, textAlign: 'right' },
  clearInert: { ...text.label, color: color.muted, opacity: 0.45, width: 62, textAlign: 'right' },
})
