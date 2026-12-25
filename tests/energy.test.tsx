import { expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'

const BAND = {
  plugin: 'mission-complete',
  component: 'AbovePrompt',
  requestId: 'band',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: true,
    maxRows: 10,
    bodyColumns: 75,
    scroll: { offset: 0, bodyRows: 10 },
    view: {},
  },
} as const

const done = { answer: 'ok', durationMs: 5000, isAborted: false, turnId: 't1', reason: 'answer' } as const
const start = { cwd: '/', surface: 'terminal', isInteractive: true } as const
const LOW = { type: 'Text', text: /ENERGY LOW/ } as const

/** Stands for the engine; `measure` moves the context and says so. */
const engine = ($: any, on: On) => {
  let percent: number | undefined
  const made: string[] = []

  mock.clock(on)
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('prompt.edit', (_, e) => ({ text: e.text, cursor: e.cursor }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('session.usage', () => ({
    value: { startedAt: 0, context: { window: 200_000, percent }, rateLimits: [], cost: { usd: 0 } } as any,
  }))
  on('ui.notify', () => (made.push('notify'), { value: { isSent: true, channel: 'terminal_bell' } }))
  on('process.run', () => {
    made.push('run')

    return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })

  const measure = async (used: number | undefined) => {
    percent = used
    await $.session.measure({ context: { window: 200_000, percent }, rateLimits: [], changed: ['context'] })
  }

  /** Fills the context without a word, as in the middle of a turn. */
  const grow = (used: number) => {
    percent = used
  }

  return { made, measure, grow }
}

const type = ($: any) =>
  $.prompt.edit({ origin: { kind: 'composer' }, text: '', cursor: 0, start: 0, end: 0, inputText: 'h' })

for (const surface of ['terminal', 'desktop', 'vscode'] as const) {
  test(`${surface}: it warns from a quarter left, not before`, async ($, on) => {
    const { measure } = engine($, on)
    const within = surface === 'vscode' ? {} : { in: 'energy' }

    await $.session.start(start)
    await measure(74)
    const ui = await $.ui.mount({ ...BAND, surface })
    expect(await ui.find(LOW)).toBeUndefined()
    expect(await ui.find({ key: 'energy' })).toBeUndefined()

    await measure(75)
    expect(await ui.find({ ...LOW, ...within })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /EN 25% · \/compact TO RECHARGE/, ...within })).toBeDefined()
    await ui.unmount()
  })
}

test('it warns once, until the context has been freed', async ($, on) => {
  const { measure } = engine($, on)

  await $.session.start(start)
  await measure(80)
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  await ui.press({ key: 'ack' })
  expect(await ui.find({ key: 'energy' })).toBeUndefined()
  await measure(85)
  expect(await ui.find({ key: 'energy' })).toBeUndefined()

  await measure(10)
  await measure(80)
  expect(await ui.find({ key: 'energy' })).toBeDefined()
  await type($)
  expect(await ui.find({ key: 'energy' })).toBeUndefined()

  // Just after /clear or /compact nothing has been measured.
  await measure(undefined)
  await measure(80)
  expect(await ui.find({ key: 'energy' })).toBeDefined()
  await measure(undefined)
  expect(await ui.find({ key: 'energy' })).toBeUndefined()
  await ui.unmount()
})

test('at the end of a turn it joins the finish banner, and Dismiss clears both', async ($, on) => {
  const { measure } = engine($, on)

  await $.session.start(start)
  await measure(78)
  await $.turn.complete(done)
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })

  expect(await ui.find({ type: 'Text', text: /MISSION COMPLETE.*EN 22% LOW · \/compact/, in: 'alarm' })).toBeDefined()
  expect(await ui.find({ key: 'energy' })).toBeUndefined()
  await ui.press({ key: 'ack' })
  expect(await ui.find({ key: 'alarm' })).toBeUndefined()
  expect(await ui.find({ key: 'energy' })).toBeUndefined()
  await ui.unmount()
})

test('it warns in the middle of a turn, before the next request', async ($, on) => {
  const { measure, grow } = engine($, on)

  on('turn.step', async function* (_, e) {
    return { turnId: e.turnId, index: e.index, answer: '', toolUses: [], stopReason: 'end_turn', usage: null }
  })
  await $.session.start(start)
  await measure(40)
  grow(81)

  const step = { turnId: 't1', index: 1, model: 'claude-opus-5-6', messageCount: 1 }
  for await (const _ of ($ as any).turn.step({ ...step, agentId: 'a1' })) {}
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await ui.find({ key: 'energy' })).toBeUndefined()

  for await (const _ of ($ as any).turn.step(step)) {}
  expect(await ui.find({ type: 'Text', text: /EN 19%/, in: 'energy' })).toBeDefined()
  await ui.unmount()
})

test('while it stands it keeps up with the context', async ($, on) => {
  const { measure } = engine($, on)

  await $.session.start(start)
  await measure(76)
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  await measure(83)
  expect(await ui.find({ type: 'Text', text: /EN 17%/, in: 'energy' })).toBeDefined()
  await ui.unmount()
})

test('it is silent, even with sound on', { options: { sound: true } }, async ($, on) => {
  const { made, measure } = engine($, on)

  await $.session.start(start)
  await measure(90)
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await ui.find({ key: 'energy' })).toBeDefined()
  expect(made).toEqual([])
  await ui.unmount()
})
