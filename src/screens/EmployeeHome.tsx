import { useState } from 'react'
import { StyleSheet, Text, TextInput, View } from 'react-native'
import type { Assignment, Availability, SlotId, User } from '../domain/types'
import { DEADLINE_LABEL, WEEK_LABEL, slotLabel, slotPartLabel, slotsByDay } from '../domain/week'
import {
  Card,
  Icon,
  PrimaryButton,
  Screen,
  StatusPill,
  WeekGrid,
  WeekSkeleton,
  color,
  icon,
  prefGlyph,
  prefLabel,
  radius,
  space,
  text,
  type Tone,
  type WeekGridRow,
} from '../ui'

type Props = {
  user: User
  availability: Availability | null
  /** From assignmentsVisibleTo — empty before publish, because the draft is private (#31). */
  shifts: Assignment[]
  /** Set when an amendment was refused, so the screen can say why. */
  refusedSlot: SlotId | null
  onConfirm: (slotId: SlotId) => void
  onDecline: (slotId: SlotId, note?: string) => void
  onAmend: (slotId: SlotId) => void
  /** The tap grid — the only capture path (#38). */
  onPickAvailability: () => void
  onBack: () => void
}

/**
 * One week, one grid.
 *
 * Shifts and availability used to be separate: a stack of large per-shift cards above the
 * availability grid, which meant the same Tuesday appeared twice and accepting a shift
 * happened nowhere near the week it belonged to. Now the grid carries both — the
 * employee's own availability recedes (`passive`), the shifts they were actually given come
 * forward, and accepting one is a tap on the day itself.
 *
 * Declining stays out of the grid deliberately. It is destructive and takes an optional
 * note, so it cannot be a single tap on the same target that accepts.
 */
export function EmployeeHome({
  user,
  availability,
  shifts,
  refusedSlot,
  onConfirm,
  onDecline,
  onAmend,
  onPickAvailability,
  onBack,
}: Props) {
  const [declining, setDeclining] = useState<SlotId | null>(null)
  const [note, setNote] = useState('')

  const assignmentAt = (slotId: SlotId) => shifts.find((s) => s.slotId === slotId)

  const rows: WeekGridRow[] = slotsByDay().map(({ day, label, slots }) => ({
    key: day,
    label,
    cells: slots.map((slotId) => {
      const assignment = assignmentAt(slotId)
      const pref = availability?.slots[slotId] ?? 'unavailable'
      const base = { key: slotId, title: slotPartLabel(slotId) }

      // Confirmed: settled, and not tappable. Changing it means declining it below (#24).
      if (assignment?.status === 'confirmed') {
        return { ...base, value: 'Working', glyph: icon.can, tone: 'confirmed' as Tone }
      }

      // Given but unanswered: the one thing on this screen that wants an action.
      if (assignment?.status === 'pending') {
        return {
          ...base,
          value: 'Accept?',
          glyph: icon.waiting,
          tone: 'submitted' as Tone,
          onPress: () => onConfirm(slotId),
        }
      }

      return {
        ...base,
        value: prefLabel[pref],
        glyph: prefGlyph[pref],
        tone: pref as Tone,
        passive: true,
        onPress: () => onAmend(slotId),
      }
    }),
  }))

  const pending = shifts.filter((s) => s.status === 'pending').length

  return (
    <Screen
      onBack={onBack}
      backLabel="Start"
      title={user.name}
      subtitle={`${WEEK_LABEL} · ${DEADLINE_LABEL}`}
      subtitleGlyph={icon.waiting}
      badge={
        shifts.length === 0 ? undefined : (
          <StatusPill
            label={pending === 0 ? 'All shifts confirmed' : `${pending} to accept`}
            glyph={pending === 0 ? icon.can : icon.waiting}
            tone={pending === 0 ? 'confirmed' : 'submitted'}
          />
        )
      }
    >
      {availability === null ? (
        <Card title="My availability">
          <Text style={styles.empty}>Nothing sent yet — it takes a few taps.</Text>
          {/* Button above the illustration: the previous order put a convincing-looking
              grid first, so people tried to tap it and never reached the action. */}
          <PrimaryButton label="Pick my availability" onPress={onPickAvailability} />
          <WeekSkeleton />
        </Card>
      ) : (
        <Card title="My week">
          <WeekGrid rows={rows} />

          <View style={styles.legend}>
            <Icon glyph={icon.waiting} size="sm" color={color.submitted} />
            <Text style={styles.legendText}>your shift</Text>
            <Icon glyph={icon.can} size="sm" color={color.available} />
            <Text style={styles.legendText}>faint = your availability</Text>
          </View>

          {refusedSlot === null ? null : (
            <View style={styles.refusedRow}>
              <Icon glyph={icon.short} size="md" color={color.short} />
              <Text style={styles.refused}>
                {slotLabel(refusedSlot)} is confirmed — decline it below to change it.
              </Text>
            </View>
          )}

          <PrimaryButton
            variant="plain"
            label="Edit the whole week"
            onPress={onPickAvailability}
          />
        </Card>
      )}

      {shifts.length === 0 ? null : (
        <Card title="Can't make one?">
          {shifts.map((shift) => (
            <View key={shift.slotId}>
              {declining === shift.slotId ? (
                <View style={styles.declineOpen}>
                  <Text style={styles.shiftName}>{slotLabel(shift.slotId)}</Text>
                  <TextInput
                    style={styles.note}
                    value={note}
                    onChangeText={setNote}
                    placeholder="Add a note for your manager (optional)"
                    placeholderTextColor={color.muted}
                    accessibilityLabel="Reason for declining"
                  />
                  <PrimaryButton
                    glyph={icon.cant}
                    label="Send decline"
                    onPress={() => {
                      onDecline(shift.slotId, note.trim() === '' ? undefined : note.trim())
                      setDeclining(null)
                      setNote('')
                    }}
                  />
                  <PrimaryButton
                    variant="plain"
                    label="Keep it"
                    onPress={() => {
                      setDeclining(null)
                      setNote('')
                    }}
                  />
                </View>
              ) : (
                <View style={styles.declineRow}>
                  <Text style={styles.shiftName}>{slotLabel(shift.slotId)}</Text>
                  <Text style={styles.declineLink} onPress={() => setDeclining(shift.slotId)}>
                    Can't make it
                  </Text>
                </View>
              )}
            </View>
          ))}
        </Card>
      )}
    </Screen>
  )
}

const styles = StyleSheet.create({
  empty: { ...text.body, color: color.muted },
  legend: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2, flexWrap: 'wrap' },
  legendText: { ...text.label, color: color.muted },
  refusedRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2 },
  refused: { ...text.label, color: color.short, flex: 1 },
  declineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
    paddingVertical: space.xs,
  },
  declineOpen: { gap: space.sm, paddingVertical: space.xs },
  shiftName: { ...text.body, color: color.ink },
  declineLink: { ...text.label, color: color.accent },
  note: {
    ...text.body,
    color: color.ink,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: radius,
    padding: space.md,
    minHeight: 52,
  },
})
