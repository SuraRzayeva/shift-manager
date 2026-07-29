import { createAiClients, hasLiveModel } from '../src/ai'
import { fakeExplainer } from '../src/ai/fakeExplainer'
import { fakeParser } from '../src/ai/fakeParser'
import { DEMO_SUBMISSIONS, SHIFTS, USERS } from '../src/data/seed'
import { allocate } from '../src/domain/allocate'
import { emptyAvailability, mergeAvailability } from '../src/domain/availability'
import type { Assignment, Gap } from '../src/domain/types'
import { WEEK_ID } from '../src/domain/week'

describe('fakeParser', () => {
  it('returns the hand-written patch for every demo sentence', async () => {
    for (const submission of DEMO_SUBMISSIONS) {
      const outcome = await fakeParser.parse(submission.sentence, WEEK_ID)
      expect(outcome).toEqual({ ok: true, patch: submission.patch })
    }
  })

  it('matches a demo sentence through case, spacing and punctuation drift', async () => {
    const outcome = await fakeParser.parse('  NOT THURSDAY,  but any weekend  ', WEEK_ID)
    const jo = DEMO_SUBMISSIONS.find((s) => s.employeeId === 'jo')!
    expect(outcome).toEqual({ ok: true, patch: jo.patch })
  })

  it('matches a demo sentence typed with a straight apostrophe', async () => {
    const alex = DEMO_SUBMISSIONS.find((s) => s.employeeId === 'alex')!
    const typed = alex.sentence.replace(/’/g, "'")
    expect(typed).not.toBe(alex.sentence) // the seeded sentence really does use a curly one
    const outcome = await fakeParser.parse(typed, WEEK_ID)
    expect(outcome).toEqual({ ok: true, patch: alex.patch })
  })

  it('returns a non-empty plausible patch on a miss, never a blank grid', async () => {
    const outcome = await fakeParser.parse('hi, is the rota out yet?', WEEK_ID)
    if (!outcome.ok) throw new Error('the fake never fails')
    expect(Object.keys(outcome.patch).length).toBeGreaterThan(0)
  })

  it('never hands back the seed patch object itself', async () => {
    const submission = DEMO_SUBMISSIONS[0]
    const outcome = await fakeParser.parse(submission.sentence, WEEK_ID)
    if (!outcome.ok) throw new Error('the fake never fails')
    outcome.patch['mon-am'] = 'unavailable'
    expect(submission.patch['mon-am']).toBe('available')
  })

  it('never fails — submission cannot be blocked by the parser', async () => {
    for (const text of ['', '   ', 'same as last week', '¡¿?!']) {
      const outcome = await fakeParser.parse(text, WEEK_ID)
      expect(outcome.ok).toBe(true)
    }
  })
})

describe('fakeExplainer', () => {
  const users = USERS

  function assignments(): Assignment[] {
    const availabilities = DEMO_SUBMISSIONS.map((s) =>
      mergeAvailability(emptyAvailability(s.employeeId, WEEK_ID), s.patch, s.sentence),
    )
    return allocate({ shifts: SHIFTS, users, availabilities, pinned: [], declines: [] })
      .assignments
  }

  it('is deterministic — the same roster gives the same sentence', async () => {
    const input = { assignments: assignments(), gaps: [], users }
    expect(await fakeExplainer.explain(input)).toBe(await fakeExplainer.explain(input))
  })

  it('describes a fully covered week', async () => {
    const sentence = await fakeExplainer.explain({ assignments: assignments(), gaps: [], users })
    expect(sentence).toBe('Alex takes 5 shifts, Sam 4 and Jo 2. The week is fully covered.')
  })

  it('names the reason and the person to call on a contract-limit gap', async () => {
    const gaps: Gap[] = [
      { slotId: 'sun-am', shortfall: 1, reason: 'all-at-contract-limit', nearMisses: ['jo'] },
    ]
    const sentence = await fakeExplainer.explain({
      assignments: assignments().filter((a) => a.slotId !== 'sun-am'),
      gaps,
      users,
    })
    expect(sentence).toBe(
      'Alex takes 5 shifts, Sam 3 and Jo 2. ' +
        'Sun morning is 1 short: only Jo was free and they are at their contract limit.',
    )
  })

  it('handles an empty roster without inventing anyone', async () => {
    const sentence = await fakeExplainer.explain({ assignments: [], gaps: [], users })
    expect(sentence).toBe('Nobody is on the rota yet. The week is fully covered.')
  })

  it('covers every gap reason with a readable phrase', async () => {
    const reasons = [
      'no-one-available',
      'all-declined',
      'all-at-contract-limit',
      'not-yet-allocated',
    ] as const

    for (const reason of reasons) {
      const sentence = await fakeExplainer.explain({
        assignments: [],
        gaps: [{ slotId: 'fri-pm', shortfall: 1, reason, nearMisses: ['jo'] }],
        users,
      })
      expect(sentence).toContain('Fri evening is 1 short')
      expect(sentence).not.toContain('undefined')
      expect(sentence.endsWith('.')).toBe(true)
    }
  })

  it('mentions that further slots are short without listing them all', async () => {
    const gaps: Gap[] = [
      { slotId: 'mon-pm', shortfall: 1, reason: 'no-one-available', nearMisses: [] },
      { slotId: 'tue-pm', shortfall: 1, reason: 'no-one-available', nearMisses: [] },
      { slotId: 'wed-pm', shortfall: 1, reason: 'no-one-available', nearMisses: [] },
    ]
    const sentence = await fakeExplainer.explain({ assignments: [], gaps, users })
    expect(sentence).toContain('Mon evening is 1 short')
    expect(sentence).toContain('2 other slots are short too.')
  })
})

describe('createAiClients', () => {
  it('hands back the fakes while the model is undecided', async () => {
    expect(hasLiveModel()).toBe(false)
    const { parser, explainer } = createAiClients()
    expect(parser).toBe(fakeParser)
    expect(explainer).toBe(fakeExplainer)
  })
})
