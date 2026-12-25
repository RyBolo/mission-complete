/** How the turn the person has not looked at yet ended. */
export type Alert = 'complete' | 'failed'

/** What the finish banner says of the turn; `used` is absent until a response measured it. */
export type Report = { durationMs: number; files: number; used?: number | undefined }

declare module 'claude-code' {
  interface PluginState {
    'mission-complete': {
      alert: Alert | null
      boot: 'playing' | 'closing' | 'over'
      report: Report | null
      /** Whether a permission prompt waits on the person. */
      waiting: boolean
    }
  }
}
