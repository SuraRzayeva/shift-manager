import { useState } from 'react'
import { StyleSheet, Text, TextInput, View } from 'react-native'
import type { Assignment, Availability, SlotId, User } from '../domain/types'
import {
  DEADLINE_LABEL,
  WEEK_LABEL,
  slotLabel,
  slotPartLabel,
  slotsByDay,
} from '../domain/week'
import {
  Card,
  PrimaryButton,
  Screen,
  StatusPill,
  WeekGrid,
  color,
  prefGlyph,
  prefLabel,
  radius,
  space,
  text,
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

  const confirmedSlots = new Set(
    shifts.filter((s) => s.status === 'confirmed').map((s) => s.slotId),
  )

  const rows: WeekGridRow[] = slotsByDay().map(({ day, label, slots }) => ({
    key: day,
    label,
    cells: slots.map((slotId) => {
      const pref = availability?.slots[slotId] ?? 'unavailable'
      return {
        key: slotId,
        title: slotPartLabel(slotId),
        value: prefLabel[pref],
        glyph: prefGlyph[pref],
        tone: pref,
        locked: confirmedSlots.has(slotId),
        onPress: () => onAmend(slotId),
      }
    }),
  }))

  return (
    <Screen
      onBack={onBack}
      backLabel="Start"
      title={user.name}
      subtitle={`${WEEK_LABEL} · ${DEADLINE_LABEL}`}
      footer={
        <PrimaryButton
          label={availability === null ? 'Pick my availability' : 'Change my availability'}
          onPress={onPickAvailability}
        />
      }
    >
      <Card title="My shifts">
        {shifts.length === 0 ? (
          <Text style={styles.empty}>
            Nothing yet — the rota has not been shared for this week.
          </Text>
        ) : (
          shifts.map((shift, index) => (
            <View
              key={shift.slotId}
              style={index === shifts.length - 1 ? styles.shiftLast : styles.shift}
            >
              <View style={styles.shiftHead}>
                <Text style={styles.shiftName}>{slotLabel(shift.slotId)}</Text>
                <StatusPill
                  label={shift.status === 'confirmed' ? 'Confirmed' : 'Needs an answer'}
                  tone={shift.status === 'confirmed' ? 'confirmed' : 'submitted'}
                />
              </View>

              {shift.status === 'pending' ? (
                <PrimaryButton label="Accept" onPress={() => onConfirm(shift.slotId)} />
              ) : null}

              {declining === shift.slotId ? (
                <>
                  <TextInput
                    style={styles.note}
                    value={note}
                    onChangeText={setNote}
                    placeholder="Add a note for your manager (optional)"
                    placeholderTextColor={color.muted}
                    accessibilityLabel="Reason for declining"
                  />
                  <PrimaryButton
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
                </>
              ) : (
                <PrimaryButton
                  variant="quiet"
                  label="Can't make it"
                  onPress={() => setDeclining(shift.slotId)}
                />
              )}
            </View>
          ))
        )}
      </Card>

      <Card title="My availability">
        {availability === null ? (
          <Text style={styles.empty}>
            You have not sent your availability yet. Pick it below — it takes a few taps.
          </Text>
        ) : (
          <>
            {refusedSlot === null ? (
              <Text style={styles.hint}>Tap a session to change it.</Text>
            ) : (
              <Text style={styles.refused}>
                {slotLabel(refusedSlot)} is confirmed — decline it above to change it.
              </Text>
            )}
            <WeekGrid rows={rows} />
          </>
        )}
      </Card>
    </Screen>
  )
}

const styles = StyleSheet.create({
  empty: { ...text.body, color: color.muted },
  hint: { ...text.label, color: color.muted },
  refused: { ...text.label, color: color.unavailable },
  shift: {
    gap: space.sm,
    paddingBottom: space.md,
    borderBottomWidth: 1,
    borderBottomColor: color.line,
  },
  shiftLast: { gap: space.sm },
  shiftHead: { gap: space.xs, alignItems: 'flex-start' },
  shiftName: { ...text.headline, color: color.ink },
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
