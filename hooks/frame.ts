/** A run of characters in one style. */
export type Run = { text: string; color: `#${string}`; backgroundColor: `#${string}` }

/** What Claude is doing: thinking, or writing and running tools. */
export type Phase = 'thinking' | 'engaging'

/** What the HUD shows; `used` is the percent of the context window filled. */
export type Status = { phase: Phase; used: number }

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

/** The words on Claude Code's own line below the HUD, and what parts them from its figures. */
export const WORDS = { thinking: '◢◤ PROCESSING', engaging: '◢◤ EXECUTING' } as const
export const WORDS_END = ' //'

// One width, so the line never jumps.
const READOUTS = {
  thinking: ['MAIN SYSTEM', 'COMBAT MODE', 'TARGET LOCK'],
  engaging: ['ORDERS SENT', 'WEAPONS HOT', 'UNITS MOVED'],
} as const
const READOUT_TICKS = 24

const GAUGE = 8

/** The percent of the context left from which it shows as running low. */
export const LOW_PERCENT = 25

/** How many gauge cells are lit: the context left, empty only when none is. */
export const energy = (used: number): number =>
  Math.min(GAUGE, Math.max(0, Math.ceil(((100 - used) * GAUGE) / 100)))

/** The whole HUD line at one moment; always the same width. */
export const frame = (tick: number, { phase, used }: Status): Run[] => {
  const shades = SHADES[phase]
  const readouts = READOUTS[phase]
  const shade = shades[Math.floor(tick / 2) % shades.length] ?? shades[0]
  const readout = readouts[Math.floor(tick / READOUT_TICKS) % readouts.length] ?? readouts[0]
  // Each readout types itself in behind a block cursor.
  const typed = tick % READOUT_TICKS
  const shown = typed < readout.length ? `${readout.slice(0, typed)}█` : readout
  const lit = energy(used)
  const charge = 100 - used <= LOW_PERCENT ? WARNING : AMBER

  return [
    { text: BADGES[phase], color: WHITE, backgroundColor: shade },
    { text: ` ${shown.padEnd(readout.length)} EN `, color: AMBER, backgroundColor: PANEL },
    { text: '▰'.repeat(lit), color: charge, backgroundColor: PANEL },
    { text: `${'▱'.repeat(GAUGE - lit)} `, color: SPENT, backgroundColor: PANEL },
  ].filter(run => run.text !== '') as Run[]
}

/** The moment shown where nothing moves: a readout fully typed out. */
export const STILL_TICK = READOUTS.thinking[0].length

export const WIDTH = [...frame(0, { phase: 'thinking', used: 0 }).map(run => run.text).join('')].length
