import { expect, test } from 'claude-code/testing'

import { WIDTH, energy, frame } from '../hooks/frame'

const SURFACES = ['terminal', 'desktop', 'vscode'] as const
const MODES = ['requesting', 'responding', 'thinking', 'tool-input', 'tool-use'] as const

const spinner = (mode: (typeof MODES)[number]) =>
  ({
    plugin: 'mission-complete',
    component: 'Spinner',
    requestId: 'main',
    props: { word: 'Working', message: null, suffix: '…', mode },
  }) as const

const HUD = { type: 'Text', text: /THINKING/ } as const
const ENGAGING = { type: 'Text', text: /ENGAGING/ } as const

for (const surface of SURFACES) {
  for (const mode of MODES) {
    test(`${surface}, ${mode}: the HUD names the phase, spinner kept`, async ($, on) => {
      on('ui.render', ($, e) => {
        const { Text } = $.ui.resolve(e)

        return <Text>engine spinner</Text>
      })

      const ui = await $.ui.mount({ ...spinner(mode), surface })
      const isAnimated = (await ui.find({ key: 'hud' })) !== undefined
      const isThinking = mode === 'thinking' || mode === 'requesting'
      const [shown, hidden] = isThinking ? [HUD, ENGAGING] : [ENGAGING, HUD]
      const within = isAnimated ? ({ in: 'hud' } as const) : {}

      expect(await ui.find({ ...shown, ...within })).toBeDefined()
      expect(await ui.find({ ...hidden, ...within })).toBeUndefined()
      expect(isAnimated).toBe(surface !== 'vscode')
      expect(await ui.find({ type: 'Text', text: /engine spinner/ })).toBeDefined()
      await ui.unmount()
    })
  }
}

for (const [surface, mode, word] of [
  ['terminal', 'thinking', '◢◤ PROCESSING //'],
  ['terminal', 'tool-use', '◢◤ EXECUTING //'],
  ['desktop', 'tool-use', 'Working…'],
  ['vscode', 'thinking', 'Working…'],
] as const) {
  test(`${surface}, ${mode}: the line below says ${word}`, async ($, on) => {
    on('ui.render', { component: 'Spinner' }, ($, e) => {
      const { Text } = $.ui.resolve(e)

      return <Text>{`line: ${e.props.word}${e.props.suffix}`}</Text>
    })

    const ui = await $.ui.mount({ ...spinner(mode), surface })

    expect((await ui.find({ type: 'Text', text: /^line: / }))?.text).toBe(`line: ${word}`)
    await ui.unmount()
  })
}

for (const surface of ['terminal', 'desktop'] as const) {
  test(`${surface}: the HUD moves and keeps running`, async $ => {
    const ui = await $.ui.mount({ ...spinner('thinking'), surface })
    const before = (await ui.find({ ...HUD, in: 'hud' }))?.text

    await ui.advance(800)
    const after = (await ui.find({ ...HUD, in: 'hud' }))?.text

    expect(after).toBeDefined()
    expect(after === before).toBe(false)
    await ui.advance(20000)
    expect(await ui.find({ ...HUD, in: 'hud' })).toBeDefined()
    await ui.unmount()
  })
}

for (const surface of SURFACES) {
  test(`${surface}: the gauge follows the context, and is full before it is measured`, async ($, on) => {
    let percent: number | undefined

    on('session.usage', () => ({
      value: { startedAt: 0, context: { window: 200_000, percent }, rateLimits: {}, cost: { usd: 0 } } as any,
    }))

    for (const [used, cells] of [[undefined, 8], [50, 4], [90, 1], [100, 0]] as const) {
      percent = used
      const ui = await $.ui.mount({ ...spinner('thinking'), surface })
      const within = surface === 'vscode' ? {} : ({ in: 'hud' } as const)
      const text = (await ui.find({ ...HUD, ...within }))?.text ?? ''

      expect(text.includes('EN ' + '▰'.repeat(cells) + '▱'.repeat(8 - cells))).toBe(true)
      await ui.unmount()
    }
  })
}

test('the gauge drains to empty only when no context is left', () => {
  expect([0, 12, 13, 50, 75, 99, 100].map(energy)).toEqual([8, 8, 7, 4, 2, 1, 0])
})

test('every frame has one width', () => {
  for (let tick = 0; tick < 200; tick += 1) {
    for (const phase of ['thinking', 'engaging'] as const) {
      for (const used of [0, 50, 100]) {
        const text = frame(tick, { phase, used }).map(run => run.text).join('')

        expect([...text].length).toBe(WIDTH)
      }
    }
  }
})
