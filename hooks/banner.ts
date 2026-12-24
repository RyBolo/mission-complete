import type { Alert } from '../types'
import type { Run } from './frame'

const WORDS = { complete: 'MISSION COMPLETE', failed: 'MISSION FAILED' } as const

const LIT = { complete: '#d9232f', failed: '#b45309' } as const
const DIM = { complete: '#5e0d15', failed: '#4a2406' } as const

// Half a second lit, half dim: one flash a second, well under what can hurt.
const FLASH_TICKS = 6
const STRIPES = '◢◤'

/** The hazard-striped banner at one moment; always the same width. */
export const banner = (alert: Alert, tick: number): Run[] => {
  const isLit = Math.floor(tick / FLASH_TICKS) % 2 === 0
  const stripes = STRIPES.repeat(3)
  const style = { color: '#ffb52e', backgroundColor: '#16100e' } as const

  return [
    { text: ` ${stripes} `, ...style },
    { text: `  ${WORDS[alert]}  `, color: '#ffffff', backgroundColor: (isLit ? LIT : DIM)[alert] },
    { text: ` ${stripes} `, ...style },
    { text: 'AWAITING ORDERS ', ...style },
  ]
}

export const bannerWidth = (alert: Alert): number =>
  [...banner(alert, 0).map(run => run.text).join('')].length
