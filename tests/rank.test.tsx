import { expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'

import { rankOf } from '../hooks/rank'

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

const done = { answer: 'ok', durationMs: 5000, isAborted: false, turnId: 't1', reason: 'answer' } as const
const start = { cwd: '/', surface: 'terminal', isInteractive: true } as const

const row = (uuid: string, ...failures: boolean[]) => ({
  role: 'assistant',
  text: '',
  uuid,
  toolUses: failures.map((isError, i) => ({ tool_use_id: `${uuid}-${i}`, tool: 'Bash', input: {}, isError })),
})

/** Stands for the engine; the rows are the conversation, and may grow. */
const engine = (on: On, rows: ReturnType<typeof row>[]) => {
  mock.clock(on)
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('session.messages', (_, e: any) => {
    const at = rows.findIndex(({ uuid }) => uuid === e.after)

    if (e.after !== undefined && at < 0) {
      return { value: { deny: 'gone' } } as any
    }

    return { value: e.last === undefined ? rows.slice(at + 1) : rows.slice(-e.last) } as any
  })
}

test('the rank follows the share of steps that failed', () => {
  expect(rankOf(0, 0)).toBeUndefined()
  expect([[5, 0], [4, 0], [10, 1], [4, 1], [2, 1], [3, 2], [1, 1]].map(([all, failed]) => rankOf(all!, failed!))).toEqual([
    'S', 'A', 'A', 'B', 'C', 'D', 'D',
  ])
})

test('only the steps of this turn count', async ($, on) => {
  const rows = [row('old', true, true, true)]

  engine(on, rows)
  await $.session.start(start)
  await $.turn.start({ text: 'go', turnId: 't1' })
  rows.push(row('new', false, false, false), row('newer', false, false))
  await $.turn.complete(done)

  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ type: 'Text', text: /RANK S · 5s/, in: 'alarm' })).toBeDefined()
  await ui.unmount()
})

test('the first turn of a conversation is ranked too', async ($, on) => {
  const rows: ReturnType<typeof row>[] = []

  engine(on, rows)
  await $.session.start(start)
  await $.turn.start({ text: 'go', turnId: 't1' })
  rows.push(row('new', false, true))
  await $.turn.complete(done)

  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ type: 'Text', text: /RANK C/, in: 'alarm' })).toBeDefined()
  await ui.unmount()
})

for (const [why, reason, isCompacted, steps] of [
  ['a failed mission', 'error', false, [false]],
  ['a turn compacted on the way', 'answer', true, [false]],
  ['a turn with no steps', 'answer', false, []],
] as const) {
  test(`no rank for ${why}`, async ($, on) => {
    const rows = [row('old')]

    engine(on, rows)
    await $.session.start(start)
    await $.turn.start({ text: 'go', turnId: 't1' })

    if (isCompacted) {
      rows.length = 0
    }

    rows.push(row('new', ...steps))
    await $.turn.complete({ ...done, reason })

    const ui = await $.ui.mount(BAND)
    expect(await ui.find({ type: 'Text', text: /5s/, in: 'alarm' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /RANK/, in: 'alarm' })).toBeUndefined()
    await ui.unmount()
  })
}
