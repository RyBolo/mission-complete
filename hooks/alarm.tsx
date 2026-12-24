import type { ClientModule } from 'claude-code'

import type { Alert } from '../types'
import { banner } from './banner'
import { TICK_MS } from './frame'

const Alarm: ClientModule<Alert, number> = (alert, surface) => {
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
      {banner(alert, surface.isMotionReduced ? 0 : (surface.state ?? 0)).map(({ text, ...style }) => (
        <Text bold {...style}>
          {text}
        </Text>
      ))}
    </Text>
  )
}

export default Alarm
