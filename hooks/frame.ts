/** A run of characters in one style. */
export type Run = { text: string; color: `#${string}`; backgroundColor: `#${string}` }

export const TICK_MS = 80

const WHITE = '#ffffff'
const PANEL = '#16100e'
const AMBER = '#ffb52e'
const SPENT = '#5c4322'
const WARNING = '#ff4b3a'

// The badge's red breathes between these, like Coral.
const REDS = ['#9d1522', '#b01826', '#c41c2a', '#d9232f', '#c41c2a', '#b01826'] as const

// One width, so the line never jumps.
const READOUTS = ['MAIN SYSTEM', 'COMBAT MODE', 'TARGET LOCK'] as const
const READOUT_TICKS = 24

const GAUGE = 8
const DRAIN_TICKS = 32
const RECHARGE_TICKS = 12

/** How many gauge cells are lit: a slow drain, then a quick recharge. */
export const energy = (tick: number): number => {
  const at = tick % (DRAIN_TICKS + RECHARGE_TICKS)

  return at < DRAIN_TICKS
    ? GAUGE - Math.floor((at * GAUGE) / DRAIN_TICKS)
    : Math.floor(((at - DRAIN_TICKS) * GAUGE) / RECHARGE_TICKS)
}

/** The whole HUD line at one moment; always the same width. */
export const frame = (tick: number): Run[] => {
  const red = REDS[Math.floor(tick / 2) % REDS.length] ?? REDS[0]
  const readout = READOUTS[Math.floor(tick / READOUT_TICKS) % READOUTS.length] ?? READOUTS[0]
  // Each readout types itself in behind a block cursor.
  const typed = tick % READOUT_TICKS
  const shown = typed < readout.length ? `${readout.slice(0, typed)}█` : readout
  const lit = energy(tick)
  const charge = lit <= 2 ? WARNING : AMBER

  return [
    { text: ' ◢ THINKING ◣ ', color: WHITE, backgroundColor: red },
    { text: ` ${shown.padEnd(readout.length)} EN `, color: AMBER, backgroundColor: PANEL },
    { text: '▰'.repeat(lit), color: charge, backgroundColor: PANEL },
    { text: `${'▱'.repeat(GAUGE - lit)} `, color: SPENT, backgroundColor: PANEL },
  ].filter(run => run.text !== '') as Run[]
}

/** The moment shown where nothing moves: a readout fully typed out. */
export const STILL_TICK = READOUTS[0].length

export const WIDTH = [...frame(0).map(run => run.text).join('')].length
