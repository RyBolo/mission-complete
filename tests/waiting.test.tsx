import { expect, test } from 'claude-code/testing'

import { PERMISSION, QUESTION as ANSWER, banner } from '../hooks/banner'

const ASK = {
  plugin: 'mission-complete',
  component: 'Ask',
  requestId: 'site:ask:t1',
  surface: 'terminal',
  props: { tool: 'Bash', input: { command: 'ls' }, tool_use_id: 't1' },
} as const

const QUESTION = {
  plugin: 'mission-complete',
  component: 'AskUserQuestion',
  requestId: 'question',
  props: { tool: 'AskUserQuestion', questions: [] as unknown[] },
} as const

const BAND = {
  plugin: 'mission-complete',
  component: 'AbovePrompt',
  requestId: 'band',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: true,
    maxRows: 10,
    bodyColumns: 100,
    scroll: { offset: 0, bodyRows: 10 },
    view: {},
  },
} as const

// A tree without the engine's own dialog in it is refused, and then no banner is
// found: so finding the banner also says that the dialog was kept.
const ORDERS = { type: 'Text', text: /AWAITING ORDERS/ } as const

test('a permission prompt has the banner above it', async $ => {
  const ui = await $.ui.mount(ASK)

  expect(await ui.find(ORDERS)).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /PERMISSION NEEDED/ })).toBeDefined()
  await ui.unmount()
})

for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
  test(`${surface}: a question has the banner above it`, async $ => {
      const ui = await $.ui.mount({ ...QUESTION, surface })
    const isAnimated = surface === 'terminal' || surface === 'desktop'

    expect(await ui.find({ ...ORDERS, ...(isAnimated ? { in: 'orders' } : {}) })).toBeDefined()
      await ui.unmount()
  })
}

// Only the terminal lets a mod draw at its permission prompt.
for (const [surface, isShown] of [['desktop', true], ['vscode', true], ['terminal', false]] as const) {
  test(`${surface}: the band ${isShown ? 'shows' : 'leaves out'} a permission wait, until it is over`, async ($, on) => {
    on('session.state', (_, e) => ({ status: e.status }))
    const within = surface === 'desktop' ? { in: 'orders' } : {}

    await ($ as any).session.state({ status: 'waiting', waitingFor: 'permission prompt' })
    const ui = await $.ui.mount({ ...BAND, surface })
    expect((await ui.find({ ...ORDERS, ...(isShown ? within : {}) })) !== undefined).toBe(isShown)

    await ($ as any).session.state({ status: 'busy' })
    expect(await ui.find(ORDERS)).toBeUndefined()
    expect(await ui.find({ key: 'orders' })).toBeUndefined()
    await ui.unmount()
  })
}

test('the band leaves a question to the banner above the question', async ($, on) => {
  on('session.state', (_, e) => ({ status: e.status }))
  await ($ as any).session.state({ status: 'waiting', waitingFor: 'input needed' })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })

  expect(await ui.find({ key: 'orders' })).toBeUndefined()
  await ui.unmount()
})

test('waiting makes no sound and sends no notification, even with sound on', { options: { sound: true } }, async ($, on) => {
  let made = 0

  on('session.state', (_, e) => ({ status: e.status }))
  on('ui.notify', () => ((made += 1), { value: { isSent: true, channel: 'terminal_bell' } }))
  on('process.run', () => {
    made += 1

    return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  await ($ as any).session.state({ status: 'waiting', waitingFor: 'permission prompt' })
  const ui = await $.ui.mount(ASK)

  expect(await ui.find(ORDERS)).toBeDefined()
  expect(made).toBe(0)
  await ui.unmount()
})

test('waiting is amber with dark words, lit and dim', () => {
  for (const shown of [PERMISSION, ANSWER]) {
    const looks = [0, 6].map(tick => banner(shown, tick).find(run => run.text.includes('AWAITING ORDERS')))

    expect(looks.map(run => [run?.color, run?.backgroundColor])).toEqual([
      ['#16100e', '#ffb52e'],
      ['#16100e', '#b87d14'],
    ])
  }
})
