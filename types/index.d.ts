/** How the turn the person has not looked at yet ended. */
export type Alert = 'complete' | 'failed'

declare module 'claude-code' {
  interface PluginState {
    'mission-complete': { alert: Alert | null; boot: 'playing' | 'closing' | 'over' }
  }
}
