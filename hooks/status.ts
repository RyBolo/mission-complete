import { LOW_PERCENT } from './frame'

const DIM = '#a07c45'
const WARNING = '#ff4b3a'

/** What the status bar shows; `used` is undefined until a response measured it. */
export type Session = { used: number | undefined; model: string; cwd: string; columns: number }

type Part = { text: string; color: `#${string}` }

/** `claude-opus-5-6` as people say it; a name it does not know stays as it is. */
export const modelName = (id: string): string => {
  const [, family, major, minor] = /^claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?![\d.])/.exec(id) ?? []

  return family === undefined
    ? id
    : `${family.charAt(0).toUpperCase()}${family.slice(1)} ${major}${minor === undefined ? '' : `.${minor}`}`
}

/** The folder with the home folder as `~`. */
export const folder = (cwd: string): string =>
  cwd.replace(/^(?:[a-z]:)?[\\/](?:users|home)[\\/][^\\/]+(?=[\\/]|$)/i, '~')

/** One line: the context left, the model, the folder. A long folder loses its front. */
export const statusBar = ({ used, model, cwd, columns }: Session): Part[] => {
  const left = used === undefined ? undefined : 100 - used
  const context = `◢ CONTEXT ${left === undefined ? '--' : `${left}%`} ◣`
  const name = `  ${modelName(model)}`
  const path = [...folder(cwd)]
  const room = columns - [...context, ...name].length - 2
  const shown = path.length <= room ? path : room > 8 ? ['…', ...path.slice(1 - room)] : []

  return [
    { text: context, color: left !== undefined && left <= LOW_PERCENT ? WARNING : DIM },
    { text: shown.length === 0 ? name : `${name}  ${shown.join('')}`, color: DIM },
  ]
}
