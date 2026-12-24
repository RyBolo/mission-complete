import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, Timer } from 'claude-code'

import type { Alert } from '../types'
import { banner, bannerWidth } from './banner'
import { chime, notify } from './chime'
import { STILL_TICK, WIDTH, frame } from './frame'

const CHIME_EVERY_MS = 20_000
const MOST_CHIMES = 15 // about five minutes, then the banner waits in silence

const pending = atom({ plugin: 'mission-complete', key: 'alert' } as const, null)

let repeat: Timer | undefined

const silence = () => {
  repeat?.cancel()
  repeat = undefined
}

const acknowledge = async ($: EngineInterface) => {
  silence()

  if ((await read($, pending)) !== null) {
    await update($, pending, () => null)
  }
}

const raise = async ($: EngineInterface, alert: Alert, hasSound: boolean) => {
  silence()
  await update($, pending, () => alert)

  // A notification can ring the terminal's bell, so it counts as sound too.
  if (!hasSound) {
    return
  }

  void notify($, alert)
  void chime($, alert)

  // Already looking at this window: one chime is enough.
  const { value: focus } = await $.state.get({ plugin: 'engine', key: 'focus' })

  if (focus === 'focused') {
    return
  }

  let chimes = 1

  repeat = $.clock.every(CHIME_EVERY_MS, () => {
    chimes += 1
    void chime($, alert)

    if (chimes >= MOST_CHIMES) {
      silence()
    }
  })
}

/** The percent of the context window filled; 0 until a response has measured it. */
const contextUsed = async ($: EngineInterface): Promise<number> => {
  try {
    return (await $.session.usage()).context.percent ?? 0
  } catch {
    return 0 // a gauge is no reason to lose the spinner
  }
}

export const register: Register = (on, options) => {
  const hasSound = options.sound === true
  let isInteractive = false

  on('session.start', ($, e, next) => {
    isInteractive = e.isInteractive

    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)

    // A subagent's end is not the end, and someone who interrupts is here.
    if (isInteractive && e.agentId === undefined && e.reason !== 'aborted') {
      await raise($, e.reason === 'answer' ? 'complete' : 'failed', hasSound)
    }

    return result
  })

  // Typing, sending and a new turn each say the person (or the work) is back.
  on('prompt.edit', async ($, e, next) => {
    void acknowledge($)

    return next(e)
  })

  on('prompt.change', { origin: { kind: 'history' } }, async ($, e, next) => {
    void acknowledge($)

    return next(e)
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      await acknowledge($)
    }

    return next(e)
  })

  on('session.end', ($, e, next) => {
    silence()

    return next(e)
  })

  // Coming back to the window stops the sound; the banner stays until touched.
  on('state.set', { plugin: 'engine', key: 'focus' }, ($, e, next) => {
    if (e.value === 'focused') {
      silence()
    }

    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const alert = await read($, pending)

    if (alert === null || e.props.hasSurvey) {
      return next(e)
    }

    if (e.surface === 'terminal' || e.surface === 'desktop') {
      const { Box, Button, Client } = $.ui.resolve(e)

      return (
        <Box flexDirection="row" gap={1}>
          <Client key="alarm" module="./alarm.tsx" props={alert} width={bannerWidth(alert)} height={1} />
          <Button key="ack" label="Dismiss" onPress={() => acknowledge($)} />
        </Box>
      )
    }

    const { Box, Button, Text } = $.ui.resolve(e)

    return (
      <Box flexDirection="row" gap={1}>
        <Text>
          {banner(alert, 0).map(({ text, ...style }) => (
            <Text bold {...style}>
              {text}
            </Text>
          ))}
        </Text>
        <Button key="ack" label="Dismiss" onPress={() => acknowledge($)} />
      </Box>
    )
  })

  on('ui.render', { component: 'Spinner' }, async ($, e, next) => {
    // 'requesting' is the wait before Claude's reply starts: to the person
    // watching, that is thinking too. Writing and running tools are engaging.
    const { mode } = e.props
    const phase = mode === 'thinking' || mode === 'requesting' ? 'thinking' : 'engaging'
    const status = { phase, used: await contextUsed($) } as const
    const spinner = await next(e)

    // The HUD sits on its own row, so a narrow window keeps the spinner whole.
    if (e.surface === 'terminal' || e.surface === 'desktop') {
      const { Box, Client } = $.ui.resolve(e)

      return (
        <Box flexDirection="column">
          <Client key="hud" module="./hud.tsx" props={status} width={WIDTH} height={1} />
          {spinner}
        </Box>
      )
    }

    // VS Code has no `Client` to animate with, so its HUD holds still.
    const { Box, Text } = $.ui.resolve(e)

    return (
      <Box flexDirection="column">
        <Text>
          {frame(STILL_TICK, status).map(({ text, ...style }) => (
            <Text bold {...style}>
              {text}
            </Text>
          ))}
        </Text>
        {spinner}
      </Box>
    )
  })
}
