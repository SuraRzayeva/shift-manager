import type { Assignment, Gap, User } from '../domain/types'

/**
 * The allocator decides; the model only describes (#22). The input is an
 * already-decided roster — there is no path by which explaining changes an assignment.
 */
export type ExplainInput = {
  assignments: Assignment[]
  gaps: Gap[]
  users: User[]
}

export interface RosterExplainer {
  explain(input: ExplainInput): Promise<string>
}
