import type { ClientModule } from 'claude-code'

import { STILL_TICK, TICK_MS, frame } from './frame'
import type { Phase } from './frame'

const Hud: ClientModule<Phase, number> = (phase, surface) => {
  const { Text } = surface.elements

  if (surface.state === undefined) {
    let tick = 0

    surface.setState(tick)
    surface.every(TICK_MS, () => {
      tick += 1
      surface.setState(tick)
    })
  }

  const tick = surface.isMotionReduced ? STILL_TICK : (surface.state ?? 0)

  return (
    <Text>
      {frame(tick, phase).map(({ text, ...style }) => (
        <Text bold {...style}>
          {text}
        </Text>
      ))}
    </Text>
  )
}

export default Hud
