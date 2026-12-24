import { expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'

const BAND = {
  plugin: 'mission-complete',
  component: 'AbovePrompt',
  requestId: 'band',
  surface: 'terminal',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 10,
    bodyColumns: 100,
    scroll: { offset: 0, bodyRows: 10 },
    view: {},
  },
} as const

const done = { answer: 'ok', durationMs: 5, isAborted: false, turnId: 't1', reason: 'answer' } as const

const notified: string[] = []

/** Stands for the engine; counts the chimes. */
const engine = (on: On, focus: 'focused' | 'blurred' | 'unknown') => {
  const heard: string[] = []

  notified.length = 0

  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('state.get', { plugin: 'engine', key: 'focus' }, () => ({ value: { value: focus, version: 1 } }))
  on('ui.notify', () => {
    notified.push('sent')

    return { value: { isSent: true, channel: 'terminal_bell' } }
  })
  on('process.run', (_, e) => {
    heard.push(e.argv.join(' '))

    return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })

  return heard
}

const LOUD = { options: { sound: true } } as const

const start = { cwd: '/', surface: 'terminal', isInteractive: true } as const

test('away: the banner stands and the chime repeats, until a new turn', LOUD, async ($, on) => {
  const clock = mock.clock(on)
  const heard = engine(on, 'blurred')

  await $.session.start(start)
  await $.turn.complete(done)
  await clock.settle()
  expect(heard.length).toBe(1)

  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ type: 'Text', text: /MISSION COMPLETE/, in: 'alarm' })).toBeDefined()
  await clock.advance(41_000)
  expect(heard.length).toBe(3)

  await $.turn.start({ text: 'next', turnId: 't2' })
  await clock.advance(100_000)
  expect(heard.length).toBe(3)
  expect(await ui.find({ key: 'alarm' })).toBeUndefined()
  await ui.unmount()
})

test('the chime gives up after 15, the banner does not', LOUD, async ($, on) => {
  const clock = mock.clock(on)
  const heard = engine(on, 'unknown')

  await $.session.start(start)
  await $.turn.complete(done)
  await clock.advance(3_600_000)
  expect(heard.length).toBe(15)

  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ key: 'alarm' })).toBeDefined()
  await ui.unmount()
})

test('already looking: one chime, and Dismiss clears the banner', LOUD, async ($, on) => {
  const clock = mock.clock(on)
  const heard = engine(on, 'focused')

  await $.session.start(start)
  await $.turn.complete(done)
  await clock.advance(100_000)
  expect(heard.length).toBe(1)

  const ui = await $.ui.mount(BAND)
  await ui.press({ key: 'ack' })
  expect(await ui.find({ key: 'alarm' })).toBeUndefined()
  await ui.unmount()
})

test('typing clears it', LOUD, async ($, on) => {
  const clock = mock.clock(on)
  const heard = engine(on, 'blurred')

  on('prompt.edit', (_, e) => ({ text: e.text, cursor: e.cursor }))
  await $.session.start(start)
  await $.turn.complete(done)

  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ key: 'alarm' })).toBeDefined()
  await ($ as any).prompt.edit({ origin: { kind: 'composer' }, text: '', cursor: 0, start: 0, end: 0, inputText: 'h' })
  await clock.advance(60_000)
  expect(await ui.find({ key: 'alarm' })).toBeUndefined()
  expect(heard.length).toBe(1)
  await ui.unmount()
})

test('an error says so', LOUD, async ($, on) => {
  mock.clock(on)
  engine(on, 'focused')
  await $.session.start(start)
  await $.turn.complete({ ...done, reason: 'error' })

  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ type: 'Text', text: /MISSION FAILED/, in: 'alarm' })).toBeDefined()
  await ui.unmount()
})

test('quiet for a subagent, an interrupt and a session with nobody there', LOUD, async ($, on) => {
  const clock = mock.clock(on)
  const heard = engine(on, 'blurred')

  await $.session.start(start)
  await $.turn.complete({ ...done, agentId: 'a1' })
  await $.turn.complete({ ...done, reason: 'aborted', isAborted: true })
  await $.session.start({ ...start, isInteractive: false })
  await $.turn.complete(done)
  await clock.advance(60_000)
  expect(heard.length).toBe(0)
})

test('by default the banner stands in silence', async ($, on) => {
  const clock = mock.clock(on)
  const heard = engine(on, 'blurred')

  await $.session.start(start)
  await $.turn.complete(done)
  await clock.advance(100_000)
  expect(heard.length).toBe(0)
  expect(notified.length).toBe(0)

  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ type: 'Text', text: /MISSION COMPLETE/, in: 'alarm' })).toBeDefined()
  await ui.unmount()
})
