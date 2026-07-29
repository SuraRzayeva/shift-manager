import { useState } from 'react'
import { StyleSheet, Text, TextInput } from 'react-native'
import { DEADLINE_LABEL, WEEK_LABEL } from '../domain/week'
import { Card, PrimaryButton, Screen, color, radius, space, text } from '../ui'

type Props = {
  parsing: boolean
  onSubmit: (sentence: string) => void
  onBack: () => void
}

/**
 * The secondary path: say it in a sentence instead of tapping. Free text, never a
 * structured form — if it is more effort than a chat message it will not get used
 * (decisions.md).
 *
 * This is where it beats the grid: an amendment like "actually Saturday's off now" is one
 * spoken line against finding two cells. Voice is the platform keyboard's dictation button
 * (#35) — the TextInput receives text either way, at zero dependency cost, and the app
 * stays runnable in Expo Go.
 */
export function CaptureScreen({ parsing, onSubmit, onBack }: Props) {
  const [sentence, setSentence] = useState('')
  const canSubmit = sentence.trim().length > 0 && !parsing

  return (
    <Screen
      title="Say it in a sentence"
      subtitle={`${WEEK_LABEL} · ${DEADLINE_LABEL}`}
      footer={
        <>
          <PrimaryButton
            label={parsing ? 'Reading it…' : 'Read my availability'}
            onPress={() => onSubmit(sentence.trim())}
            disabled={!canSubmit}
          />
          <PrimaryButton variant="plain" label="Back" onPress={onBack} />
        </>
      }
    >
      <Card title="However you like">
        <TextInput
          style={styles.input}
          value={sentence}
          onChangeText={setSentence}
          editable={!parsing}
          multiline
          autoFocus
          placeholder="Not Thursday, but any weekend"
          placeholderTextColor={color.muted}
          accessibilityLabel="Your availability, in your own words"
        />
        <Text style={styles.hint}>
          Tap the microphone on your keyboard if you would rather speak it. You will get a
          grid to check before anything is saved.
        </Text>
      </Card>
    </Screen>
  )
}

const styles = StyleSheet.create({
  input: {
    ...text.body,
    fontSize: 19,
    color: color.ink,
    minHeight: 120,
    borderWidth: 1,
    borderColor: color.line,
    borderRadius: radius,
    padding: space.md,
    textAlignVertical: 'top',
  },
  hint: { ...text.label, color: color.muted },
})
