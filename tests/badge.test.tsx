import { expect, test } from 'claude-code/testing'

const SURFACES = ['terminal', 'desktop', 'vscode'] as const
const MODES = ['requesting', 'responding', 'thinking', 'tool-input', 'tool-use'] as const

for (const surface of SURFACES) {
  for (const mode of MODES) {
    test(`${surface}, ${mode}: badge only while thinking, spinner kept`, async ($, on) => {
      on('ui.render', ($, e) => {
        const { Text } = $.ui.resolve(e)

        return <Text>engine spinner</Text>
      })

      const ui = await $.ui.mount({
        plugin: 'thinking-badge',
        component: 'Spinner',
        requestId: 'main',
        surface,
        props: { word: 'Working', message: null, suffix: '…', mode },
      })

      const badge = await ui.find({ type: 'Text', text: /THINKING/ })
      expect(badge !== undefined).toBe(mode === 'thinking')
      expect(await ui.find({ type: 'Text', text: /engine spinner/ })).toBeDefined()
      await ui.unmount()
    })
  }
}
