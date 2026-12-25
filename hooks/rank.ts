import type { Rank } from '../types'

// A clean turn shorter than this is an A: too little was asked of it for an S.
const LEAST_FOR_S = 5

/** How smoothly a turn went, by the share of its steps that failed; none without steps. */
export const rankOf = (steps: number, failed: number): Rank | undefined => {
  if (steps === 0) {
    return undefined
  }

  if (failed === 0) {
    return steps >= LEAST_FOR_S ? 'S' : 'A'
  }

  const share = failed / steps

  return share <= 0.1 ? 'A' : share <= 0.25 ? 'B' : share <= 0.5 ? 'C' : 'D'
}
