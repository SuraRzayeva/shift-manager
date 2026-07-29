import { useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { submissionStatus } from '../domain/availability'
import type { Availability, User, UserId } from '../domain/types'
import { DEADLINE_LABEL, WEEK_LABEL } from '../domain/week'
import { PersonCard, PrimaryButton, Screen, color, icon, space, text } from '../ui'

type Props = {
  users: User[]
  availabilities: Availability[]
  onOpenUser: (userId: UserId) => void
  onReset: () => void
}

/**
 * The demo's four entry points, and the reliable root to return to.
 *
 * All four cards fit one screen: the gaps here are deliberately tighter than the frame's
 * default, because this is a chooser and scrolling to find yourself on it would be absurd.
 */
export function LaunchScreen({ users, availabilities, onOpenUser, onReset }: Props) {
  const manager = users.find((u) => u.role === 'manager')
  const employees = users.filter((u) => u.role === 'employee')
  const submitted = new Set(availabilities.map((a) => a.employeeId))
  const status = submissionStatus(users, availabilities)

  return (
    <Screen
      title="Shifts"
      subtitle={`${WEEK_LABEL} · ${DEADLINE_LABEL}`}
      subtitleGlyph={icon.waiting}
      footer={<ResetControl onReset={onReset} />}
    >
      <View style={styles.list}>
        {manager === undefined ? null : (
          <PersonCard
            name={manager.name}
            meta="Plans the week"
            statusLabel={
              status.submitted === status.total
                ? `All ${status.total} in`
                : `${status.submitted} of ${status.total} in`
            }
            statusGlyph={status.submitted === status.total ? icon.can : icon.waiting}
            statusTone={status.submitted === status.total ? 'covered' : 'submitted'}
            onPress={() => onOpenUser(manager.id)}
          />
        )}

        <Text style={styles.sectionLabel}>Team</Text>

        {employees.map((employee) => (
          <PersonCard
            key={employee.id}
            name={employee.name}
            meta={`${employee.contractShifts} shifts a week`}
            statusLabel={submitted.has(employee.id) ? 'Availability in' : 'Waiting'}
            statusGlyph={submitted.has(employee.id) ? icon.can : icon.waiting}
            statusTone={submitted.has(employee.id) ? 'covered' : 'submitted'}
            onPress={() => onOpenUser(employee.id)}
          />
        ))}
      </View>
    </Screen>
  )
}

/**
 * Two-tap confirm rather than a system dialog — a native alert blocks the JS bridge and is
 * a bad thing to trigger mid-demo (§9.1). Disarms itself so it cannot be left primed.
 */
function ResetControl({ onReset }: { onReset: () => void }) {
  const [armed, setArmed] = useState(false)

  useEffect(() => {
    if (!armed) return
    const timer = setTimeout(() => setArmed(false), 4000)
    return () => clearTimeout(timer)
  }, [armed])

  return (
    <PrimaryButton
      variant={armed ? 'quiet' : 'plain'}
      label={armed ? 'Tap again to reset everything' : 'Reset demo'}
      onPress={() => {
        if (!armed) {
          setArmed(true)
          return
        }
        setArmed(false)
        onReset()
      }}
    />
  )
}

const styles = StyleSheet.create({
  list: { gap: space.sm },
  sectionLabel: {
    ...text.caption,
    color: color.muted,
    textTransform: 'uppercase',
    paddingTop: space.sm,
    paddingBottom: space.xs,
  },
})
