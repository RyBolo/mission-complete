import { expect, test } from 'claude-code/testing'
import type { On } from 'claude-code'

import { LEAST, LOGO_ROWS, boot, bootTicks, offAt } from '../hooks/boot'

const SYSTEM = { version: '2.1.0', model: 'Opus', plan: 'Max', cwd: '~/work', agent: null }

const welcome = (isLive = true, columns = 120, rows = 40) =>
  ({
    plugin: 'mission-complete',
    component: 'Welcome',
    requestId: 'site:welcome',
    surface: 'terminal',
    viewport: { columns, rows },
    props: { ...SYSTEM, isLive },
  }) as const

const LOGO = { type: 'Text', text: /engine logo/ } as const

const engine = (on: On, turns = 0) => {
  on('session.turns', () => ({ value: turns }))
  on('ui.message', () => ({}))
  on('prompt.edit', (_, e) => ({ text: e.text, cursor: e.cursor }))
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)

    return <Text>engine logo</Text>
  })
}

test('it plays through, then hands over to the logo', async ($, on) => {
  engine(on)
  const ui = await $.ui.mount(welcome())

  expect(await ui.find({ key: 'boot' })).toBeDefined()
  expect(await ui.find(LOGO)).toBeUndefined()
  await ui.advance(3200)
  expect(await ui.find({ type: 'Text', text: /Claude Code v2\.1\.0/, in: 'boot' })).toBeDefined()
  await ui.advance(5000)
  expect(await ui.find({ key: 'boot' })).toBeUndefined()
  expect(await ui.find(LOGO)).toBeDefined()
  await ui.unmount()
})

test('the logo is in its place, first of all, while the rest switches off', async ($, on) => {
  engine(on)
  const ui = await $.ui.mount(welcome())
  const system = { ...SYSTEM, columns: 120, rows: 30 }

  await ui.advance((offAt(system) - 4) * 80)
  expect(await ui.find(LOGO)).toBeUndefined()
  await ui.advance(8 * 80)
  expect(await ui.find({ key: 'boot' })).toBeDefined()

  const drawn = JSON.stringify(await ui.drawn())

  expect(drawn.includes('engine logo') && drawn.indexOf('engine logo') < drawn.indexOf('startup.tsx')).toBe(true)
  await ui.unmount()
})

test('typing skips it', async ($, on) => {
  engine(on)
  const ui = await $.ui.mount(welcome())

  await ($ as any).prompt.edit({ origin: { kind: 'composer' }, text: '', cursor: 0, start: 0, end: 0, inputText: 'h' })
  await ui.advance(200)
  expect(await ui.find({ key: 'boot' })).toBeUndefined()
  expect(await ui.find(LOGO)).toBeDefined()
  await ui.unmount()
})

for (const [name, event, turns] of [
  ['a copy', welcome(false), 0],
  ['a narrow window', welcome(true, 50), 0],
  ['a short window', welcome(true, 120, 20), 0],
  ['a resumed conversation', welcome(), 3],
] as const) {
  test(`${name} keeps the logo`, async ($, on) => {
    engine(on, turns)
    const ui = await $.ui.mount(event)

    expect(await ui.find(LOGO)).toBeDefined()
    expect(await ui.find({ key: 'boot' })).toBeUndefined()
    await ui.unmount()
  })
}

const LONG = { ...SYSTEM, cwd: `C:/${'deep/'.repeat(40)}end`, agent: 'reviewer' }

for (const room of [LEAST, { columns: 91, rows: 22 }, { columns: 120, rows: 30 }, { columns: 240, rows: 60 }]) {
  test(`every moment fills ${room.columns} by ${room.rows}, within what a Client may draw`, () => {
    for (const session of [SYSTEM, LONG, { ...SYSTEM, model: '', cwd: '' }]) {
      const system = { ...session, ...room }

      for (let tick = 0; tick <= bootTicks(system) + 2; tick += 3) {
        const drawn = boot(tick, system)

        expect(tick < offAt(system) ? drawn.length === room.rows : drawn.length <= room.rows).toBe(true)
        expect(drawn.every(row => row.reduce((sum, run) => sum + [...run.text].length, 0) === room.columns)).toBe(true)
        expect(JSON.stringify(drawn).length + drawn.flat().length * 50 < 100_000).toBe(true)
      }
    }
  })
}

test('it switches off like an old television: ever smaller, then nothing', () => {
  const system = { ...SYSTEM, columns: 120, rows: 30 }
  const lit = (tick: number) =>
    boot(tick, system)
      .flat()
      .filter(run => run.backgroundColor !== undefined || run.text.trim() !== '')
      .reduce((sum, run) => sum + [...run.text].length, 0)
  const sizes = Array.from({ length: bootTicks(system) - offAt(system) + 1 }, (_, at) => lit(offAt(system) + at))

  expect(lit(offAt(system) - 1)).toBe(120 * 30)
  expect(sizes.every((size, at) => at === 0 || size <= (sizes[at - 1] ?? 0))).toBe(true)
  expect(sizes[sizes.length - 1]).toBe(0)
})

test('what sits below comes up in small steps, and ends under the logo', () => {
  for (const rows of [LEAST.rows, 30, 60]) {
    const system = { ...SYSTEM, columns: 120, rows }
    const heights = Array.from({ length: bootTicks(system) - offAt(system) + 2 }, (_, at) => boot(offAt(system) - 1 + at, system).length)
    const steps = heights.slice(1).map((height, at) => (heights[at] ?? 0) - height)

    expect(heights[0]).toBe(rows)
    expect(heights[heights.length - 1]).toBe(LOGO_ROWS)
    expect(steps.every(step => step >= 0 && step <= Math.ceil(rows / 7))).toBe(true)
  }
})
