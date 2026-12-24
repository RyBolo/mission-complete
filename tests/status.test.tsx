import { expect, test } from 'claude-code/testing'

import { folder, modelName, statusBar } from '../hooks/status'

const line = (props: { text?: string | null; isManaged?: boolean; maxRows?: number } = {}) =>
  ({
    plugin: 'mission-complete',
    component: 'StatusLine',
    requestId: 'status',
    surface: 'terminal',
    props: { text: null, isManaged: false, isWorking: false, maxRows: 5, columns: 100, ...props },
  }) as const

for (const [name, props, isOurs] of [
  ['with no status line, it shows', {}, true],
  ["the person's own line wins", { text: 'mine' }, false],
  ["an organization's line wins", { isManaged: true }, false],
  ['with no row to spare, it hides', { maxRows: 0 }, false],
] as const) {
  test(name, async ($, on) => {
    on('session.usage', () => ({
      value: { startedAt: 0, context: { window: 200_000, percent: 26 }, rateLimits: {}, cost: { usd: 0 } } as any,
    }))
    on('session.model', () => ({ value: 'claude-opus-5-6' }))
    on('session.cwd', () => ({ value: 'C:\\Users\\sam\\work' }))
    on('ui.render', ($, e) => {
      const { Text } = $.ui.resolve(e)

      return <Text>engine line</Text>
    })

    const ui = await $.ui.mount(line(props))

    expect((await ui.find({ type: 'Text', text: /CONTEXT 74%.*Opus 5\.6 {2}~\\work/ })) !== undefined).toBe(isOurs)
    expect((await ui.find({ type: 'Text', text: /engine line/ })) !== undefined).toBe(!isOurs)
    await ui.unmount()
  })
}

test('names read the way people say them', () => {
  expect(['claude-opus-5-6', 'claude-sonnet-5-20270101', 'claude-haiku-5-5[1m]', 'my-model'].map(modelName)).toEqual([
    'Opus 5.6',
    'Sonnet 5',
    'Haiku 5.5',
    'my-model',
  ])
  expect(['C:\\Users\\sam', '/home/sam/a', '/Users/sam/a', 'D:\\work'].map(folder)).toEqual(['~', '~/a', '~/a', 'D:\\work'])
})

test('it warns at a quarter left, waits for a measure, and always fits', () => {
  const session = { model: 'claude-opus-5-6', cwd: `/home/sam/${'deep/'.repeat(40)}end`, columns: 60 }
  const color = (used: number) => statusBar({ ...session, used })[0]?.color

  expect(color(74) === color(0)).toBe(true)
  expect(color(75) === color(0)).toBe(false)
  expect(statusBar({ ...session, used: undefined })[0]?.text).toBe('◢ CONTEXT -- ◣')

  for (const columns of [36, 60, 100]) {
    const text = statusBar({ ...session, used: 0, columns }).map(part => part.text).join('')

    expect([...text].length <= columns).toBe(true)
  }
})
