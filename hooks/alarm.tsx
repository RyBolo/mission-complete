import type { ClientModule } from 'claude-code'

import { banner } from './banner'
import type { Banner } from './banner'
import { TICK_MS } from './frame'

const Alarm: ClientModule<Banner, number> = (shown, surface) => {
  const { Text } = surface.elements

  if (surface.state === undefined) {
    let tick = 0

    surface.setState(tick)
    surface.every(TICK_MS, () => {
      tick += 1
      surface.setState(tick)
    })
  }

  return (
    <Text>
      {banner(shown, surface.isMotionReduced ? 0 : (surface.state ?? 0)).map(({ text, ...style }) => (
        <Text bold {...style}>
          {text}
        </Text>
      ))}
    </Text>
  )
}

export default Alarm
