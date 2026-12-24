import type { Run } from './frame'

/** What the start-up reports, as Claude Code's own logo words it, and its room. */
export type System = {
  version: string
  model: string
  plan: string
  cwd: string
  agent: string | null
  columns: number
  rows: number
}

type Color = Run['color']
/** With no background, the terminal's own shows. */
type Cell = { text: string; color: Color; backgroundColor?: Color }
type Canvas = Cell[][]

/** The least room the start-up can be drawn in. */
export const LEAST = { columns: 60, rows: 14 } as const

/** The rows of Claude Code's own logo, which takes the top as the screen switches off. */
export const LOGO_ROWS = 3

const BLACK = '#000000'
const WHITE = '#ffffff'
const PANEL = '#0f0b0a'
const GRID = '#2a1f1a'
const RED = '#d9232f'
const AMBER = '#ffb52e'
const DIM = '#8a6a3a'
const FAINT = '#3a2a18'
const GREEN = '#5fd38d'

// The start-up, in ticks: a spark opens the screen, a reticle closes in while
// one check follows another, it locks, the title comes up, the screen switches off.
const OPEN_AT = 5
const AIM_AT = 9
const CHECKS_AT = 14
const CHECK_TICKS = 4
const LOCK_TICKS = 13
const TITLE_TICKS = 16
const OFF_TICKS = 12
const LIFT_TICKS = 9

const TITLE = 'M I S S I O N   S T A R T'

const STATIC = [...'#%&/<>*+=░▒']
const WAVE = [...'▁▂▃▄▅▆▇']
const LABEL_WIDTH = 11

/** The same scatter for the same moment and place, so a redraw never flickers. */
const scatter = (tick: number, place: number): number => {
  const wave = Math.sin(tick * 12.9898 + place * 78.233) * 43758.5453

  return wave - Math.floor(wave)
}

const pick = (from: readonly string[], at: number): string => from[Math.floor(at * from.length)] ?? ' '

/** `color` on its way to black: 0 is untouched, 1 is gone. */
const darken = (color: Color, amount: number): Color => {
  if (amount <= 0) {
    return color
  }

  const kept = 1 - Math.min(1, Math.max(0, amount))
  const part = (at: number) =>
    Math.round(parseInt(color.slice(at, at + 2), 16) * kept)
      .toString(16)
      .padStart(2, '0')

  return `#${part(1)}${part(3)}${part(5)}`
}

const canvas = (columns: number, rows: number, backgroundColor: Color): Canvas =>
  Array.from({ length: rows }, () =>
    Array.from({ length: columns }, () => ({ text: ' ', color: BLACK, backgroundColor }) as Cell),
  )

/** Writes over what is there; what falls outside the canvas is dropped. */
const write = (on: Canvas, x: number, y: number, text: string, color: Color, backgroundColor?: Color): void => {
  ;[...text].forEach((character, index) => {
    const cell = on[y]?.[x + index]

    if (cell !== undefined) {
      cell.text = character
      cell.color = color
      cell.backgroundColor = backgroundColor ?? cell.backgroundColor
    }
  })
}

const lines = ({ version, model, plan, cwd, agent }: System): [string, string][] => [
  ['FRAME', `Claude Code v${version}`],
  ['CORE', model || 'Syncing'], // empty until Claude Code knows the model
  ['GENERATOR', plan],
  ...(agent === null ? [] : [['PILOT', agent] as [string, string]]),
  ...(cwd === '' ? [] : [['SECTOR', cwd] as [string, string]]),
]

/** Cut to fit: a path from the front, since its end says the most. */
const fit = (label: string, value: string, width: number): string[] => {
  const all = [...value]

  if (all.length <= width) {
    return all
  }

  return label === 'SECTOR' ? ['…', ...all.slice(1 - width)] : [...all.slice(0, width - 1), '…']
}

const lockAt = (system: System): number => CHECKS_AT + (lines(system).length + 1) * CHECK_TICKS
const titleAt = (system: System): number => lockAt(system) + LOCK_TICKS
/** The tick from which the screen switches off. */
export const offAt = (system: System): number => titleAt(system) + TITLE_TICKS

/** The tick by which the screen is off and the start-up is over. */
export const bootTicks = (system: System): number => offAt(system) + OFF_TICKS + LIFT_TICKS

/** Hazard stripes along the edges and faint marks between them. */
const backdrop = (on: Canvas, columns: number, rows: number, tick: number): void => {
  const stripes = '◢◤'.repeat(Math.ceil(columns / 2)).slice(0, columns)

  for (let y = 2; y < rows - 2; y += 3) {
    for (let x = 4 + (y % 2) * 4; x < columns - 2; x += 12) {
      write(on, x, y, '+', GRID)
    }
  }

  write(on, 0, 0, stripes, tick % 12 < 6 ? DIM : FAINT)
  write(on, 0, rows - 1, stripes, tick % 12 < 6 ? DIM : FAINT)
}

/** One pixel of the reticle, or null where the backdrop shows through. */
const reticle = (x: number, y: number, size: number, tick: number, lock: number): Color | null => {
  const middle = (size - 1) / 2
  const [dx, dy] = [x - middle, y - middle]
  const away = Math.hypot(dx, dy)
  const isLocked = tick >= lock
  const aim = Math.min(1, Math.max(0, (tick - AIM_AT) / (lock - AIM_AT)))
  const color = !isLocked ? AMBER : tick - lock < 5 ? WHITE : RED
  const isOn = (radius: number) => Math.abs(away - radius) < 0.6

  // The outer ring: three arcs, turning until it locks.
  const turn = Math.atan2(dy, dx) / (Math.PI * 2) + 1 + Math.min(tick, lock) * 0.02

  if (isOn(middle)) {
    return (turn * 3) % 1 < 0.7 ? (isLocked ? color : DIM) : null
  }

  // The inner ring closes in on the target.
  if (isOn(middle * (0.85 - aim * 0.4))) {
    return color
  }

  // Hairs along the axes, clear of the middle; then the target itself.
  if (Math.min(Math.abs(dx), Math.abs(dy)) < 1 && away > middle * 0.6 && away < middle) {
    return isLocked ? color : DIM
  }

  return away < (isLocked ? middle * 0.2 : 1) ? color : null
}

/** Draws a square of pixels, each one column by half a row. */
const paint = (on: Canvas, left: number, top: number, size: number, at: (x: number, y: number) => Color | null): void => {
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const color = at(x, y)
      const cell = on[top + Math.floor(y / 2)]?.[left + x]

      if (color === null || cell === undefined) {
        continue
      }

      if (y % 2 === 0) {
        cell.text = '▀'
        cell.color = color
      } else if (cell.text === '▀') {
        cell.backgroundColor = color
      } else {
        cell.text = '▄'
        cell.color = color
      }
    }
  }
}

/** The reticle, and beside it what the session runs on. */
const hangar = (on: Canvas, system: System, tick: number): void => {
  const { columns, rows } = system
  const scale = columns >= 92 && rows >= 20 ? 2 : 1
  const aimRows = 8 * scale
  const aimWidth = aimRows * 2 // a pixel is one column by half a row
  const infoWidth = Math.min(52, columns - aimWidth - 6)
  const valueWidth = infoWidth - LABEL_WIDTH - 4
  const left = Math.floor((columns - aimWidth - infoWidth - 3) / 2)
  const top = Math.floor((rows - aimRows) / 2)
  const side = left + aimWidth + 3
  const lit = tick - lockAt(system)

  paint(on, left, top, aimWidth, (x, y) =>
    tick < AIM_AT ? null : reticle(x, y, aimWidth, tick, lockAt(system)),
  )

  if (tick < AIM_AT) {
    return
  }

  lines(system).forEach(([label, value], index) => {
    const at = tick - CHECKS_AT - index * CHECK_TICKS
    const y = top + index * scale

    if (at <= 0) {
      return
    }

    const text = fit(label, value, valueWidth)
    const solved = Math.floor((at * text.length) / CHECK_TICKS)
    const noise = text.slice(solved).map((_, place) => pick(STATIC, scatter(at, place)))
    const isDone = at >= CHECK_TICKS

    write(on, side, y, label, DIM)
    write(on, side + LABEL_WIDTH, y, text.slice(0, solved).join(''), AMBER)
    write(on, side + LABEL_WIDTH + Math.min(solved, text.length), y, noise.join(''), RED)
    write(on, side + infoWidth - 3, y, isDone ? 'OK' : '..', isDone ? GREEN : DIM)
  })

  const wave = Array.from({ length: valueWidth - 1 }, (_, place) =>
    pick(WAVE, lit < 0 ? scatter(tick, place) * 0.8 : (Math.sin((place + tick) * 0.7) + 1) * 0.49),
  )
  const output = top + aimRows - 2 * scale

  write(on, side, output, 'OUTPUT', DIM)
  write(on, side + LABEL_WIDTH, output, wave.join(''), lit < 0 ? DIM : RED)
  write(on, side + infoWidth - 3, output, lit < 0 ? '..' : 'OK', lit < 0 ? DIM : GREEN)

  const foot = top + aimRows - scale

  if (lit >= 0) {
    write(on, side, foot, 'ALL SYSTEMS NOMINAL', lit % 4 < 2 && lit < 6 ? WHITE : GREEN)
    return
  }

  const percent = Math.floor((tick * 100) / lockAt(system))
  const cells = infoWidth - 6
  const full = Math.floor((percent * cells) / 100)

  write(on, side, foot, '▰'.repeat(full), AMBER)
  write(on, side + full, foot, '▱'.repeat(cells - full), FAINT)
  write(on, side + cells + 1, foot, `${percent}%`, AMBER)
}

/** MISSION START, coming up between two thin lines that open from the middle. */
const sortie = (on: Canvas, { columns, rows }: System, at: number): void => {
  const middle = Math.floor(rows / 2)
  const center = Math.floor(columns / 2)
  const reach = Math.min(22, (at + 1) * 4)

  write(on, center - reach, middle - 2, '─'.repeat(reach * 2), RED)
  write(on, center - reach, middle + 2, '─'.repeat(reach * 2), RED)
  write(on, center - Math.floor(TITLE.length / 2), middle, TITLE, darken(WHITE, 1 - at / 6))
}

/** Shows only what the spark has opened so far, from the middle row outwards. */
const shutter = (on: Canvas, { columns, rows }: System, tick: number): void => {
  const middle = Math.floor(rows / 2)
  const open = tick < OPEN_AT ? 0 : ((tick - OPEN_AT + 1) * rows) / 2 / (AIM_AT - OPEN_AT)
  const reach = Math.min(columns, Math.ceil(((tick + 1) * columns) / OPEN_AT))
  const from = Math.floor((columns - reach) / 2)

  on.forEach((row, y) => {
    const away = Math.abs(y - middle)

    if (away > open || open === 0) {
      row.forEach(cell => Object.assign(cell, { text: ' ', color: BLACK, backgroundColor: BLACK }))
    }

    if (away === Math.floor(open)) {
      write(on, from, y, '━'.repeat(reach), tick < OPEN_AT ? WHITE : AMBER)
    }
  })
}

// The picture's share of its height and width as it collapses, then the share of
// its width left to the bright line it leaves.
const SQUEEZE = [
  [0.8, 1],
  [0.6, 0.98],
  [0.42, 0.95],
  [0.26, 0.9],
  [0.14, 0.84],
  [0.07, 0.78],
] as const
const LINE = [0.75, 0.5, 0.25, 0.08] as const
const DOT = [WHITE, DIM] as const

/** An old television switching off: the picture, squashed to a line, then a dot. */
const switchOff = (picture: Canvas, { columns, rows }: System, at: number): Canvas => {
  const off = Array.from({ length: rows }, () => Array.from({ length: columns }, (): Cell => ({ text: ' ', color: BLACK })))
  const middle = Math.floor(rows / 2)
  const center = Math.floor(columns / 2)
  const [tall, wide] = SQUEEZE[at] ?? [0, 0]

  if (tall > 0) {
    const half = Math.max(1, Math.floor((rows / 2) * tall))
    const reach = Math.floor((columns / 2) * wide)
    const edge = at < SQUEEZE.length / 2 ? AMBER : WHITE

    // Rows are squashed together; the sides are only cut, so words stay words.
    for (let y = 1 - half; y < half; y += 1) {
      const from = picture[middle + Math.trunc((y * rows) / 2 / half)]

      off[middle + y]?.forEach((_, x, row) => {
        const cell = from?.[x]

        if (cell !== undefined && Math.abs(x - center) < reach) {
          row[x] = { ...cell }
        }
      })
    }

    write(off, center - reach, middle - half, '━'.repeat(reach * 2), edge)
    write(off, center - reach, middle + half, '━'.repeat(reach * 2), edge)

    return off
  }

  const line = LINE[at - SQUEEZE.length]
  const dot = DOT[at - SQUEEZE.length - LINE.length]

  if (line !== undefined) {
    const reach = Math.max(2, Math.floor((columns / 2) * line))

    write(off, center - reach, middle, '━'.repeat(reach * 2), WHITE)
  } else if (dot !== undefined) {
    write(off, center - 1, middle, '━━', dot)
  }

  return off
}

/**
 * The rows still taken as the screen switches off, so that what sits below comes up
 * with its lower edge, then glides the rest of the way to under the logo.
 */
const roomAt = ({ rows }: System, at: number): number => {
  const middle = Math.floor(rows / 2)
  const [tall] = SQUEEZE[at] ?? [0]

  if (at < OFF_TICKS) {
    return Math.min(rows, middle + 1 + Math.floor((rows / 2) * tall))
  }

  const left = Math.max(0, 1 - (at - OFF_TICKS + 1) / LIFT_TICKS)

  return LOGO_ROWS + Math.round((middle + 1 - LOGO_ROWS) * left ** 2)
}

/** Neighbours in one style become one run. */
const runs = (row: Cell[]): Cell[] => {
  const merged: Cell[] = []

  for (const cell of row) {
    const last = merged[merged.length - 1]
    // A blank shows no color of its own, so it joins whatever it follows.
    const color = cell.text === ' ' && last !== undefined ? last.color : cell.color

    if (last !== undefined && last.color === color && last.backgroundColor === cell.backgroundColor) {
      last.text += cell.text
    } else {
      merged.push({ ...cell, color })
    }
  }

  return merged
}

/** The start-up at one moment, a row at a time; it fills its room until it switches off. */
export const boot = (tick: number, system: System): Cell[][] => {
  const { columns, rows } = system
  const on = canvas(columns, rows, PANEL)
  const title = tick - titleAt(system)

  backdrop(on, columns, rows, tick)

  if (title >= 0) {
    sortie(on, system, title)
  } else {
    hangar(on, system, tick)
  }

  if (tick < AIM_AT) {
    shutter(on, system, tick)
  }

  const off = tick - offAt(system)

  return (off < 0 ? on : switchOff(on, system, off).slice(0, roomAt(system, off))).map(runs)
}
