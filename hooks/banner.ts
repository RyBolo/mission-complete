import type { Alert } from '../types'
import type { Run } from './frame'

/** What a banner says: how a turn ended, or that Claude waits, or runs low; `detail` follows it. */
export type Banner = { kind: Alert | 'waiting' | 'energy'; detail: string }

const WORDS = { complete: 'MISSION COMPLETE', failed: 'MISSION FAILED', waiting: 'AWAITING ORDERS', energy: 'ENERGY LOW' } as const

const LIT = { complete: '#d9232f', failed: '#b45309', waiting: '#ffb52e', energy: '#3a0d0a' } as const
const DIM = { complete: '#5e0d15', failed: '#4a2406', waiting: '#b87d14', energy: '#16100e' } as const
// Dark on amber: white would be hard to read there.
const INK = { complete: '#ffffff', failed: '#ffffff', waiting: '#16100e', energy: '#ff4b3a' } as const

export const PERMISSION: Banner = { kind: 'waiting', detail: 'PERMISSION NEEDED' }
export const QUESTION: Banner = { kind: 'waiting', detail: 'ANSWER NEEDED' }

// Half a second lit, half dim: one flash a second, well under what can hurt.
const FLASH_TICKS = 6
const STRIPES = '◢◤'

/** The hazard-striped banner at one moment; always the same width. */
export const banner = ({ kind, detail }: Banner, tick: number): Run[] => {
  const isLit = Math.floor(tick / FLASH_TICKS) % 2 === 0
  const stripes = STRIPES.repeat(3)
  const style = { color: '#ffb52e', backgroundColor: '#16100e' } as const

  return [
    { text: ` ${stripes} `, ...style },
    { text: `  ${WORDS[kind]}  `, color: INK[kind], backgroundColor: (isLit ? LIT : DIM)[kind] },
    { text: ` ${stripes} `, ...style },
    ...(detail === '' ? [] : [{ text: `${detail} `, ...style }]),
  ]
}

export const bannerWidth = (shown: Banner): number =>
  [...banner(shown, 0).map(run => run.text).join('')].length
