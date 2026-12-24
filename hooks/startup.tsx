import type { ClientModule } from 'claude-code'

import { boot, bootTicks, offAt } from './boot'
import type { System } from './boot'
import { TICK_MS } from './frame'

const Startup: ClientModule<System & { skip: number }, number> = (system, surface) => {
  const { Box, Text } = surface.elements
  const last = bootTicks(system)

  if (surface.state === undefined) {
    let tick = 0

    surface.setState(tick)
    surface.every(TICK_MS, () => {
      // Over: say so until the logo takes this place. Less motion skips it all.
      if (surface.isMotionReduced || tick >= last) {
        surface.post('over')

        return
      }

      tick += 1
      surface.setState(tick)

      if (tick >= offAt(system)) {
        surface.post('closing')
      }
    })
  }

  return (
    <Box flexDirection="column">
      {boot(surface.isMotionReduced ? last : (surface.state ?? 0), system).slice(system.skip).map(row => (
        <Text wrap="truncate">
          {row.map(({ text, ...style }) => (
            <Text bold {...style}>
              {text}
            </Text>
          ))}
        </Text>
      ))}
    </Box>
  )
}

export default Startup
