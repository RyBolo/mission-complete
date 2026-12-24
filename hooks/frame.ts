/** A run of characters in one style. */
export type Run = { text: string; color: `#${string}`; backgroundColor: `#${string}` }

/** What Claude is doing: thinking, or writing and running tools. */
export type Phase = 'thinking' | 'engaging'

export const TICK_MS = 80

const WHITE = '#ffffff'
const PANEL = '#16100e'
const AMBER = '#ffb52e'
const SPENT = '#5c4322'
const WARNING = '#ff4b3a'

// Each badge breathes between its shades, like Coral.
const SHADES = {
  thinking: ['#9d1522', '#b01826', '#c41c2a', '#d9232f', '#c41c2a', '#b01826'],
  engaging: ['#164a7a', '#1a558c', '#1e609e', '#226bb0', '#1e609e', '#1a558c'],
} as const

// One width, so the line never jumps between phases.
const BADGES = { thinking: ' ◢ THINKING ◣ ', engaging: ' ◢ ENGAGING ◣ ' } as const

// One width, so the line never jumps.
const READOUTS = {
  thinking: ['MAIN SYSTEM', 'COMBAT MODE', 'TARGET LOCK'],
  engaging: ['ORDERS SENT', 'WEAPONS HOT', 'UNITS MOVED'],
} as const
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
export const frame = (tick: number, phase: Phase): Run[] => {
  const shades = SHADES[phase]
  const readouts = READOUTS[phase]
  const shade = shades[Math.floor(tick / 2) % shades.length] ?? shades[0]
  const readout = readouts[Math.floor(tick / READOUT_TICKS) % readouts.length] ?? readouts[0]
  // Each readout types itself in behind a block cursor.
  const typed = tick % READOUT_TICKS
  const shown = typed < readout.length ? `${readout.slice(0, typed)}█` : readout
  const lit = energy(tick)
  const charge = lit <= 2 ? WARNING : AMBER

  return [
    { text: BADGES[phase], color: WHITE, backgroundColor: shade },
    { text: ` ${shown.padEnd(readout.length)} EN `, color: AMBER, backgroundColor: PANEL },
    { text: '▰'.repeat(lit), color: charge, backgroundColor: PANEL },
    { text: `${'▱'.repeat(GAUGE - lit)} `, color: SPENT, backgroundColor: PANEL },
  ].filter(run => run.text !== '') as Run[]
}

/** The moment shown where nothing moves: a readout fully typed out. */
export const STILL_TICK = READOUTS.thinking[0].length

export const WIDTH = [...frame(0, 'thinking').map(run => run.text).join('')].length
