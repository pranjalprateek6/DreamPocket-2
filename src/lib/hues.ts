import { isObject } from './objects'
import type { Goal } from './types'

/** A pocket is marked with the colour of its picture everywhere: charts, the wallet bar, legends. */
export const goalHue = (g: Pick<Goal, 'cover' | 'cover_image'>) => `var(--hue-${!g.cover_image && isObject(g.cover) ? g.cover : 'headphones'})`
