import { useEffect } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { submissionStatus } from '../domain/availability'
import { rosterState } from '../domain/roster'
import type {
  Availability,
  Gap,
  Roster,
  RosterState,
  Shift,
  User,
  UserId,
} from '../domain/types'
import { DEADLINE_LABEL, WEEK_LABEL, slotLabel, slotPartLabel, slotsByDay } from '../domain/week'
import {
  Card,
  Icon,
  PrimaryButton,
  Screen,
  StatusPill,
  WeekGrid,
  color,
  icon,
  radius,
  reasonLabel,
  space,
  text,
  type Tone,
  type WeekGridRow,
} from '../ui'

type Props = {
  users: User[]
  availabilities: Availability[]
  roster: Roster
  shifts: Shift[]
  gaps: Gap[]
  onFill: () => void
  onPublish: () => void
  /** Called when the screen finds a roster with assignments and no explanation (#29). */
  onNeedExplanation: () => void
  onBack: () => void
}

const STATE_LABEL: Record<RosterState, string> = {
  draft: 'Draft — not shared yet',
  awaiting: 'Awaiting replies',
  short: 'Short staffed',
  confirmed: 'Fully confirmed',
}

const STATE_TONE: Record<RosterState, Tone> = {
  draft: 'neutral',
  awaiting: 'submitted',
  short: 'short',
  confirmed: 'confirmed',
}

/** 'Alex', 'Alex and Jo', 'Alex, Sam and Jo' */
function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

export function ManagerScreen({
  users,
  availabilities,
  roster,
  shifts,
  gaps,
  onFill,
  onPublish,
  onNeedExplanation,
  onBack,
}: Props) {
  const status = submissionStatus(users, availabilities)
  const state = rosterState(roster, shifts, users, availabilities)
  const nameOf = (id: UserId) => users.find((u) => u.id === id)?.name ?? id

  const hasAssignments = roster.assignments.length > 0
  const needsExplanation = hasAssignments && roster.explanation === null

  useEffect(() => {
    if (needsExplanation) onNeedExplanation()
  }, [needsExplanation, onNeedExplanation])

  const rows: WeekGridRow[] = slotsByDay().map(({ day, label, slots }) => ({
    key: day,
    label,
    cells: slots.map((slotId) => {
      const shift = shifts.find((s) => s.slotId === slotId)
      if (shift === undefined) {
        return {
          key: slotId,
          title: slotPartLabel(slotId),
          value: 'Closed',
          tone: 'no-demand' as Tone,
        }
      }
      const on = roster.assignments
        .filter((a) => a.slotId === slotId)
        .map((a) => nameOf(a.employeeId))
      const covered = on.length >= shift.requiredHeadcount
      return {
        key: slotId,
        title: slotPartLabel(slotId),
        // Who is on, not how many. A name on a shift already says it is covered, so the
        // count only earns its place when the shift is short — where it is the whole point.
        value: on.length === 0 ? 'Nobody yet' : on.join(', '),
        detail: covered ? undefined : `${on.length} of ${shift.requiredHeadcount}`,
        tone: (covered ? 'covered' : 'short') as Tone,
      }
    }),
  }))

  return (
    <Screen
      onBack={onBack}
      backLabel="Start"
      title={WEEK_LABEL}
      subtitle={DEADLINE_LABEL}
      subtitleGlyph={icon.waiting}
      badge={<StatusPill label={STATE_LABEL[state]} tone={STATE_TONE[state]} />}
      footer={
        <View style={styles.actions}>
          <View style={styles.action}>
            <PrimaryButton label={hasAssignments ? 'Re-run' : 'Fill the week'} onPress={onFill} />
          </View>
          {roster.publishedAt === null ? (
            <View style={styles.action}>
              <PrimaryButton
                variant="quiet"
                label="Publish"
                onPress={onPublish}
                disabled={!hasAssignments}
              />
            </View>
          ) : null}
        </View>
      }
    >
      {/* Missing submissions get their own block, above everything else. Buried in a
          neutral card at the bottom it read as trivia; it is the manager's next action. */}
      {status.missing.length > 0 ? (
        <View style={styles.waiting}>
          <Icon glyph={icon.waiting} size="lg" color={color.submitted} />
          <View style={styles.blockCopy}>
            <Text style={styles.waitingCount}>
              Waiting on {joinNames(status.missing.map(nameOf))}
            </Text>
            <Text style={styles.waitingNames}>
              {status.missing.length} of {status.total} still to send
            </Text>
          </View>
        </View>
      ) : (
        <View style={styles.allIn}>
          <Icon glyph={icon.can} size="lg" color={color.available} />
          <Text style={styles.allInText}>
            All {status.total} have sent their availability
          </Text>
        </View>
      )}

      {roster.explanation === null ? null : (
        <Card title="What the model makes of it">
          <Text style={styles.explanation}>{roster.explanation}</Text>
        </Card>
      )}

      <Card title="Who is on">
        <WeekGrid rows={rows} />
      </Card>

      {gaps.map((gap) => {
        const notes = roster.declines.filter((d) => d.slotId === gap.slotId && d.note !== undefined)
        return (
          <Card key={gap.slotId} title="Short">
            <View style={styles.gapHead}>
              <Text style={styles.gapTitle}>{slotLabel(gap.slotId)}</Text>
              <StatusPill
                glyph={icon.short}
                label={`${gap.shortfall} short`}
                tone="short"
              />
            </View>
            <Text style={styles.body}>{reasonLabel[gap.reason]}</Text>
            {gap.nearMisses.length > 0 ? (
              <View style={styles.callRow}>
                <Icon glyph={icon.call} size="md" color={color.accent} />
                <Text style={styles.call}>{joinNames(gap.nearMisses.map(nameOf))}</Text>
              </View>
            ) : null}
            {notes.map((decline) => (
              <Text key={decline.employeeId} style={styles.note}>
                {nameOf(decline.employeeId)}: “{decline.note}”
              </Text>
            ))}
          </Card>
        )
      })}
    </Screen>
  )
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: space.sm },
  action: { flex: 1 },
  waiting: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm + space.xs,
    backgroundColor: color.submittedTint,
    borderRadius: radius,
    padding: space.md,
  },
  blockCopy: { flex: 1, gap: 2 },
  waitingCount: { ...text.headline, color: color.submitted },
  waitingNames: { ...text.body, color: color.submitted },
  allIn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm + space.xs,
    backgroundColor: color.availableTint,
    borderRadius: radius,
    padding: space.md,
  },
  allInText: { ...text.callout, color: color.available },
  explanation: { ...text.body, fontSize: 19, color: color.ink, lineHeight: 27 },
  body: { ...text.body, color: color.inkSoft },
  gapHead: { gap: space.xs, alignItems: 'flex-start' },
  gapTitle: { ...text.headline, color: color.ink },
  callRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2 },
  call: { ...text.callout, color: color.accent },
  note: { ...text.body, color: color.inkSoft, fontStyle: 'italic' },
})
