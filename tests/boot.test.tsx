import { expect, test } from 'claude-code/testing'
import type { On } from 'claude-code'

import { LEAST, boot, bootTicks } from '../hooks/boot'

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
  on('session.end', () => ({ sessionId: 's1' }))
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

test('the logo keeps the room of the start-up, until the session ends', async ($, on) => {
  engine(on)
  const ui = await $.ui.mount(welcome())

  await ui.advance(8000)
  expect(await ui.find(LOGO)).toBeDefined()
  expect(JSON.stringify(await ui.drawn()).includes('"height":27')).toBe(true)
  await ui.unmount()

  await ($ as any).session.end({ reason: 'clear', sessionId: 's1' })
  const next = await $.ui.mount(welcome())

  expect(await next.find(LOGO)).toBeDefined()
  expect(JSON.stringify(await next.drawn()).includes('"height":27')).toBe(false)
  await next.unmount()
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

        expect(drawn.length).toBe(room.rows)
        expect(drawn.every(row => row.reduce((sum, run) => sum + [...run.text].length, 0) === room.columns)).toBe(true)
        expect(JSON.stringify(drawn).length + drawn.flat().length * 50 < 100_000).toBe(true)
      }
    }
  })
}

test('it ends in black', () => {
  const system = { ...SYSTEM, columns: 120, rows: 30 }
  const colors = new Set(boot(bootTicks(system), system).flat().map(run => run.backgroundColor + run.color))

  expect([...colors]).toEqual(['#000000#000000'])
})
