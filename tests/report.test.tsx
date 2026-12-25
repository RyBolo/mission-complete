import { expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'

import { fit, reportLines } from '../hooks/report'

const band = (bodyColumns: number) =>
  ({
    plugin: 'mission-complete',
    component: 'AbovePrompt',
    requestId: 'band',
    surface: 'terminal',
    props: {
      hasSurvey: false,
      isCollapsed: false,
      isWorking: false,
      maxRows: 10,
      bodyColumns,
      scroll: { offset: 0, bodyRows: 10 },
      view: {},
    },
  }) as const

const done = { answer: 'ok', durationMs: 252_000, isAborted: false, turnId: 't1', reason: 'answer' } as const
const start = { cwd: '/', surface: 'terminal', isInteractive: true } as const

/** Stands for the engine: every edit works, but for one held for review and one refused. */
const engine = (on: On) => {
  mock.clock(on)
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('session.usage', () => ({
    value: { startedAt: 0, context: { window: 200_000, percent: 38 }, rateLimits: {}, cost: { usd: 0 } } as any,
  }))
  on('tool.call', (_, e: any) => {
    const path = e.file_path ?? e.notebook_path

    if (path === '/refused') {
      return { deny: 'no' }
    }

    return {
      result: e.tool === 'NotebookEdit' ? { notebook_path: path } : { filePath: path, staged: path === '/staged' },
    } as any
  })
}

const edit = ($: any, path: string) =>
  $.tool.call({ tool: 'Edit', file_path: path, old_string: 'a', new_string: 'b' })

test('the banner reports the time, each changed file once, and the context left', async ($, on) => {
  engine(on)
  await $.session.start(start)
  await $.turn.start({ text: 'go', turnId: 't1' })
  await edit($, '/a')
  await edit($, '/a')
  await ($ as any).tool.call({ tool: 'Write', file_path: '/b', content: 'x' })
  await ($ as any).tool.call({ tool: 'NotebookEdit', notebook_path: '/c', new_source: 'x' })
  await edit($, '/refused')
  await edit($, '/staged')
  await $.turn.complete(done)

  const ui = await $.ui.mount(band(100))
  expect(await ui.find({ type: 'Text', text: /4m 12s · 3 FILES · EN 62%/, in: 'alarm' })).toBeDefined()
  await ui.unmount()
})

test('a new turn starts a new count, and a subagent does not', async ($, on) => {
  engine(on)
  await $.session.start(start)
  await $.turn.start({ text: 'go', turnId: 't1' })
  await edit($, '/a')
  await $.turn.complete(done)
  await $.turn.start({ text: 'again', turnId: 't2' })
  await edit($, '/b')
  await $.turn.start({ text: 'sub', turnId: 's1', agentId: 'a1' })
  await $.turn.complete({ ...done, turnId: 't2' })

  const ui = await $.ui.mount(band(100))
  expect(await ui.find({ type: 'Text', text: /4m 12s · 1 FILE · EN 62%/, in: 'alarm' })).toBeDefined()
  await ui.unmount()
})

test('a narrow window keeps the banner and drops the report', async ($, on) => {
  engine(on)
  await $.session.start(start)
  await $.turn.complete(done)

  const ui = await $.ui.mount(band(50))
  expect(await ui.find({ type: 'Text', text: /MISSION COMPLETE/, in: 'alarm' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /4m 12s/, in: 'alarm' })).toBeUndefined()
  await ui.unmount()
})

test('times read short, and what is not known or none is left out', () => {
  const time = (durationMs: number) => reportLines({ durationMs, files: 0 }, null)[0]

  expect([400, 59_600, 60_000, 252_000, 3_780_000].map(time)).toEqual(['0s', '59s', '1m 00s', '4m 12s', '1h 03m'])
  expect(reportLines({ durationMs: 5000, files: 1, used: 100 }, null)[0]).toBe('5s · 1 FILE · EN 0%')
})

test('a tight window drops the gauge first and the rank last, but keeps a low energy warning', () => {
  const told = { durationMs: 252_000, files: 3, used: 78, rank: 'S' } as const

  expect(reportLines(told, null)).toEqual([
    'RANK S · 4m 12s · 3 FILES · EN 22%',
    'RANK S · 4m 12s · 3 FILES',
    'RANK S · 4m 12s',
    'RANK S',
  ])
  expect(reportLines(told, 22)).toEqual([
    'RANK S · 4m 12s · 3 FILES · EN 22% LOW · /compact',
    'RANK S · 4m 12s · EN 22% LOW · /compact',
    'RANK S · EN 22% LOW · /compact',
    'EN 22% LOW · /compact',
  ])
  expect(fit(['long one', 'short'], 7)).toBe('short')
  expect(fit(['long one', 'short'], 3)).toBe('')
})
