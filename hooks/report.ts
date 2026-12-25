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

/** `4m 12s · 3 FILES · EN 62%`; no files, or a context not measured, is left out. */
export const reportLine = ({ durationMs, files, used }: Report): string =>
  [
    time(durationMs),
    files === 0 ? undefined : `${files} ${files === 1 ? 'FILE' : 'FILES'}`,
    used === undefined ? undefined : `EN ${100 - used}%`,
  ]
    .filter(part => part !== undefined)
    .join(' · ')
