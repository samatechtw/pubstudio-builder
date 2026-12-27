import { DEFAULT_BREAKPOINT_ID } from '@pubstudio/frontend/util-defaults'
import { youtubeId } from '@pubstudio/frontend/util-ids'
import { ComponentArgPrimitive, IComponent, Tag } from '@pubstudio/shared/type-site'

export const youtube: IComponent = {
  id: youtubeId,
  name: 'YouTube',
  tag: Tag.YouTube,
  inputs: {
    videoId: { name: 'videoId', type: ComponentArgPrimitive.String, is: '' },
    thumbnail: { name: 'thumbnail', type: ComponentArgPrimitive.String, is: '' },
  },
  style: {
    custom: {
      [DEFAULT_BREAKPOINT_ID]: {
        default: { width: '640px', 'max-width': '100%', 'aspect-ratio': '16 / 9' },
      },
    },
  },
}
