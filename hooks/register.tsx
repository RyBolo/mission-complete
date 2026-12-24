import type { Register } from 'claude-code'

export const register: Register = on => {
  on('ui.render', { component: 'Spinner' }, async ($, e, next) => {
    // Writing, running tools and waiting keep the ordinary spinner line.
    if (e.props.mode !== 'thinking') {
      return next(e)
    }

    const { Box, Text } = $.ui.resolve(e)

    return (
      <Box flexDirection="row" gap={1}>
        <Text bold color="#ffffff" backgroundColor="#a21caf">
          {' THINKING '}
        </Text>
        {await next(e)}
      </Box>
    )
  })
}
