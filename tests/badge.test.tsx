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

for (const surface of SURFACES) {
  for (const mode of MODES) {
    test(`${surface}, ${mode}: HUD only while thinking or waiting to reply, spinner kept`, async ($, on) => {
      on('ui.render', ($, e) => {
        const { Text } = $.ui.resolve(e)

        return <Text>engine spinner</Text>
      })

      const ui = await $.ui.mount({ ...spinner(mode), surface })
      const isAnimated = (await ui.find({ key: 'hud' })) !== undefined
      const hud = await ui.find(isAnimated ? { ...HUD, in: 'hud' } : HUD)
      const isExpected = mode === 'thinking' || mode === 'requesting'

      expect(hud !== undefined).toBe(isExpected)
      expect(isAnimated).toBe(isExpected && surface !== 'vscode')
      expect(await ui.find({ type: 'Text', text: /engine spinner/ })).toBeDefined()
      await ui.unmount()
    })
  }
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

test('every frame has one width, and the gauge stays in range', () => {
  for (let tick = 0; tick < 1000; tick += 1) {
    const text = frame(tick).map(run => run.text).join('')

    expect([...text].length).toBe(WIDTH)
    expect(energy(tick) >= 0 && energy(tick) <= 8).toBe(true)
  }
})
