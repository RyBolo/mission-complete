import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, Timer } from 'claude-code'

import type { Alert } from '../types'
import { banner, bannerWidth } from './banner'
import { LEAST, LOGO_ROWS } from './boot'
import { chime, notify } from './chime'
import { STILL_TICK, WIDTH, WORDS, WORDS_END, frame } from './frame'
import { statusBar } from './status'

const CHIME_EVERY_MS = 20_000
const MOST_CHIMES = 15 // about five minutes, then the banner waits in silence

const pending = atom({ plugin: 'mission-complete', key: 'alert' } as const, null)

const boot = atom({ plugin: 'mission-complete', key: 'boot' } as const, 'playing')

// Rows the start-up leaves for the prompt and what sits around it. Were the
// logo's first row to scroll away, Claude Code would stop redrawing it.
const PROMPT_ROWS = 10
const MOST_COLUMNS = 240
const MOST_ROWS = 60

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

/** Ends the start-up for good, so the logo takes its place. */
const endBoot = async ($: EngineInterface) => {
  if ((await read($, boot)) !== 'over') {
    await update($, boot, () => 'over')
  }
}

/** Whether a conversation is already on screen, as after a resume. */
const hasTurns = async ($: EngineInterface): Promise<boolean> => {
  try {
    return (await $.session.turns()) > 0
  } catch {
    return false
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

/** The percent of the context window filled; undefined until a response has measured it. */
const contextUsed = async ($: EngineInterface): Promise<number | undefined> => {
  try {
    return (await $.session.usage()).context.percent
  } catch {
    return undefined // a gauge is no reason to lose the spinner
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
    void endBoot($)

    return next(e)
  })

  on('prompt.change', { origin: { kind: 'history' } }, async ($, e, next) => {
    void acknowledge($)

    return next(e)
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      await acknowledge($)
      await endBoot($)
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

  on('ui.render', { component: 'Welcome' }, async ($, e, next) => {
    const { isLive, version, model, plan, cwd, agent } = e.props
    const columns = e.viewport?.columns ?? 0
    const rows = Math.min(MOST_ROWS, (e.viewport?.rows ?? 0) - PROMPT_ROWS)

    // A copy (an export, a preview) is no start-up.
    if (e.surface !== 'terminal' || !isLive || columns < LEAST.columns || rows < LEAST.rows) {
      return next(e)
    }

    const stage = await read($, boot)

    if (stage === 'over' || (await hasTurns($))) {
      return next(e)
    }

    const { Box, Client } = $.ui.resolve(e)
    // As it switches off, the logo takes its usual place and the rest closes below it.
    const skip = stage === 'closing' ? LOGO_ROWS : 0
    const system = { version, model, plan, cwd, agent, columns: Math.min(MOST_COLUMNS, columns), rows, skip }

    return (
      <Box flexDirection="column">
        {skip === 0 ? null : await next(e)}
        {/* No height: it gives up its rows as it closes, and what is below follows. */}
        <Client key="boot" module="./startup.tsx" props={system} width={system.columns} />
      </Box>
    )
  })

  on('ui.message', async ($, e, next) => {
    if (e.element === 'boot' && e.data === 'over') {
      await endBoot($)
    }

    if (e.element === 'boot' && e.data === 'closing' && (await read($, boot)) === 'playing') {
      await update($, boot, () => 'closing')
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

  on('ui.render', { component: 'StatusLine' }, async ($, e, next) => {
    // A status line of the person's own, or their organization's, wins.
    if (e.surface !== 'terminal' || e.props.text !== null || e.props.isManaged || e.props.maxRows < 1) {
      return next(e)
    }

    const [used, model, cwd] = await Promise.all([contextUsed($), $.session.model(), $.session.cwd()])
    const { Text } = $.ui.resolve(e)

    return (
      <Text wrap="truncate">
        {statusBar({ used, model, cwd, columns: e.props.columns }).map(({ text, color }) => (
          <Text color={color}>{text}</Text>
        ))}
      </Text>
    )
  })

  on('ui.render', { component: 'Spinner' }, async ($, e, next) => {
    // 'requesting' is the wait before Claude's reply starts: to the person
    // watching, that is thinking too. Writing and running tools are engaging.
    const { mode } = e.props
    const phase = mode === 'thinking' || mode === 'requesting' ? 'thinking' : 'engaging'
    const status = { phase, used: (await contextUsed($)) ?? 0 } as const
    // Elsewhere the word already names the step, such as the file being written.
    // A message of Claude Code's own stays as it wrote it.
    const isOurs = e.surface === 'terminal' && e.props.message === null
    const props = isOurs ? { ...e.props, word: WORDS[phase], suffix: WORDS_END } : e.props
    const spinner = await next({ ...e, props })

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
