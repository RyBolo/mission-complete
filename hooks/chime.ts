import type { EngineInterface } from 'claude-code'

import type { Alert } from '../types'

// Pitch in hertz and length in milliseconds, one pair a beep.
const NOTES = {
  complete: [[988, 90], [1319, 90], [1760, 220]],
  failed: [[440, 180], [330, 320]],
} as const

const TEXT = { complete: 'Mission complete. Awaiting orders.', failed: 'Mission failed. Awaiting orders.' }

/** One chime. A mod cannot play audio on Windows, so PowerShell beeps there. */
export async function chime($: EngineInterface, alert: Alert): Promise<void> {
  const script = NOTES[alert].map(([pitch, ms]) => `[Console]::Beep(${pitch},${ms})`).join(';')

  try {
    await $.process.run(['powershell.exe', '-NoProfile', '-NonInteractive', '-Command', script], { timeoutMs: 10000 })
  } catch {
    // No PowerShell here (macOS, Linux): the notification below still goes out.
  }
}

/** One notification through the channel the person set up, if any. */
export async function notify($: EngineInterface, alert: Alert): Promise<void> {
  try {
    await $.ui.notify(TEXT[alert], { title: 'Claude Code', key: 'alert' })
  } catch {
    // Refused or failed to write: the banner still stands.
  }
}
