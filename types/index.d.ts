/** How the turn the person has not looked at yet ended. */
export type Alert = 'complete' | 'failed'

/** How smoothly a turn went, best first. */
export type Rank = 'S' | 'A' | 'B' | 'C' | 'D'

/** What the finish banner says of the turn; `used` is absent until a response measured it. */
export type Report = { durationMs: number; files: number; used?: number | undefined; rank?: Rank | undefined }

declare module 'claude-code' {
  interface PluginState {
    'mission-complete': {
      alert: Alert | null
      boot: 'playing' | 'closing' | 'over'
      /** The percent of the context left, while the low energy warning stands. */
      energy: number | null
      report: Report | null
      /** Whether a permission prompt waits on the person. */
      waiting: boolean
    }
  }
}
