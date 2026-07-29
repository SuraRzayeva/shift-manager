import type { Gap, User, UserId } from '../domain/types'
import { slotLabel } from '../domain/week'
import type { ExplainInput, RosterExplainer } from './explain'

/** 'Alex', 'Alex and Jo', 'Alex, Sam and Jo' — never a trailing comma. */
function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

function reasonPhrase(gap: Gap, names: string[]): string {
  switch (gap.reason) {
    case 'no-one-available':
      return 'nobody was free'
    case 'all-declined':
      return names.length > 0
        ? `${joinNames(names)} turned it down`
        : 'everyone who was free turned it down'
    case 'all-at-contract-limit':
      return names.length > 0
        ? `only ${joinNames(names)} was free and they are at their contract limit`
        : 'everyone free is at their contract limit'
    case 'not-yet-allocated':
      return names.length > 0
        ? `${joinNames(names)} could cover it — re-run to fill it`
        : 'it can still be filled'
  }
}

/**
 * Builds its sentence from a template, so it is deterministic and can be asserted in a
 * test (§6.1). It describes the roster it is handed and never changes it (#22).
 */
export const fakeExplainer: RosterExplainer = {
  async explain(input: ExplainInput): Promise<string> {
    const nameOf = (id: UserId): string =>
      input.users.find((u) => u.id === id)?.name ?? id

    const counts = new Map<UserId, number>()
    for (const a of input.assignments) counts.set(a.employeeId, (counts.get(a.employeeId) ?? 0) + 1)

    // Busiest first, then employeeId — a total order, so the sentence never drifts.
    const ranked = [...counts.entries()].sort(
      (a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0),
    )

    // 'Alex takes 5 shifts, Sam 4 and Jo 2.' — the unit is stated once, then implied.
    const parts = ranked.map(([id, n], i) =>
      i === 0 ? `${nameOf(id)} takes ${n} ${n === 1 ? 'shift' : 'shifts'}` : `${nameOf(id)} ${n}`,
    )
    const coverage = parts.length === 0 ? 'Nobody is on the rota yet.' : `${joinNames(parts)}.`

    if (input.gaps.length === 0) return `${coverage} The week is fully covered.`

    const [first, ...rest] = input.gaps
    const names = first.nearMisses.map(nameOf)
    const shortfall = `${slotLabel(first.slotId)} is ${first.shortfall} short`
    const tail =
      rest.length === 0
        ? ''
        : ` ${rest.length} other ${rest.length === 1 ? 'slot' : 'slots'} ${
            rest.length === 1 ? 'is' : 'are'
          } short too.`

    return `${coverage} ${shortfall}: ${reasonPhrase(first, names)}.${tail}`
  },
}
