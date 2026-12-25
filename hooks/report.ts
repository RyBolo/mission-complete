import type { Report } from '../types'

const two = (value: number): string => String(value).padStart(2, '0')

const time = (durationMs: number): string => {
  const seconds = Math.floor(durationMs / 1000)
  const minutes = Math.floor(seconds / 60)

  if (minutes === 0) {
    return `${seconds}s`
  }

  return minutes < 60 ? `${minutes}m ${two(seconds % 60)}s` : `${Math.floor(minutes / 60)}h ${two(minutes % 60)}m`
}

const line = (...parts: (string | undefined)[]): string => parts.filter(part => part !== undefined).join(' · ')

/**
 * `RANK S · 4m 12s · 3 FILES · EN 62%`, then shorter ones for tighter windows.
 * What is none or not known is left out. `low` is the context left when a low
 * energy warning stands: it is the last thing to go.
 */
export const reportLines = ({ durationMs, files, used, rank }: Report, low: number | null): string[] => {
  const grade = rank === undefined ? undefined : `RANK ${rank}`
  const took = time(durationMs)
  const count = files === 0 ? undefined : `${files} ${files === 1 ? 'FILE' : 'FILES'}`

  const lines =
    low === null
      ? [
          line(grade, took, count, used === undefined ? undefined : `EN ${100 - used}%`),
          line(grade, took, count),
          line(grade, took),
          line(grade),
        ]
      : [
          line(grade, took, count, `EN ${low}% LOW`, '/compact'),
          line(grade, took, `EN ${low}% LOW`, '/compact'),
          line(grade, `EN ${low}% LOW`, '/compact'),
          line(`EN ${low}% LOW`, '/compact'),
        ]

  return [...new Set(lines)].filter(text => text !== '')
}

/** The low energy banner's words, then shorter ones. */
export const energyLines = (left: number): string[] => [`EN ${left}% · /compact TO RECHARGE`, `EN ${left}% · /compact`]

/** The first that fits in `columns`; '' when none does. */
export const fit = (lines: readonly string[], columns: number): string =>
  lines.find(text => [...text].length <= columns) ?? ''
