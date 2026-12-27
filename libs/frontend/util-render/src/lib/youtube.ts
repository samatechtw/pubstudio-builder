import { resolveComponent } from '@pubstudio/frontend/util-resolve'
import { IComponent, ISiteContext } from '@pubstudio/shared/type-site'
import { defineComponent, h, ref } from 'vue'
import { computeInputs } from './compute-inputs'

export const parseYouTubeId = (value: unknown): string | undefined => {
  if (typeof value !== 'string') {
    return
  }
  const match = /^https?:\/\/([a-z.-]+)(\/[^?#\s\\]*)(?:\?([^#\s]*))?(?:#\S*)?$/i.exec(
    value.trim(),
  )
  if (!match) {
    return
  }
  const hostname = match[1].toLowerCase()
  const [, , pathname, query] = match
  let id: string | undefined
  if (hostname === 'youtu.be') {
    id = pathname.match(/^\/([^/]+)\/?$/)?.[1]
  } else if (['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(hostname)) {
    if (pathname === '/watch') {
      const ids = new URLSearchParams(query).getAll('v')
      if (ids.length === 1) {
        id = ids[0]
      }
    } else {
      id = pathname.match(/^\/(?:shorts|embed)\/([^/]+)\/?$/)?.[1]
    }
  } else if (['youtube-nocookie.com', 'www.youtube-nocookie.com'].includes(hostname)) {
    id = pathname.match(/^\/embed\/([^/]+)\/?$/)?.[1]
  }
  return id && /^[\w-]{11}$/.test(id) ? id : undefined
}

export const youtubeInputs = (context: ISiteContext, component: IComponent) => {
  const source = resolveComponent(context, component.customSourceId)
  const { url, thumbnail } = computeInputs(context, component, source, {})
  return {
    url: typeof url === 'string' ? url.trim() : '',
    thumbnail: typeof thumbnail === 'string' ? thumbnail.trim() : '',
  }
}

const YouTubePlayer = defineComponent({
  props: {
    videoId: { type: String, required: true },
    thumbnail: String,
    builder: Boolean,
  },
  setup(props) {
    const playing = ref(false)
    return () => {
      const style = {
        display: 'block',
        width: '100%',
        height: '100%',
        border: '0',
        pointerEvents: props.builder ? 'none' : undefined,
      }
      if (props.thumbnail && !playing.value) {
        return h(
          'button',
          {
            type: 'button',
            'aria-label': 'Play YouTube video',
            disabled: props.builder,
            style: { ...style, position: 'relative', cursor: 'pointer', padding: '0' },
            onClick: () => (playing.value = true),
          },
          [
            h('img', {
              src: props.thumbnail,
              alt: '',
              style: { ...style, objectFit: 'cover' },
            }),
            h(
              'span',
              {
                style: {
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  transform: 'translate(-50%, -50%)',
                  background: '#000b',
                  color: 'white',
                  padding: '8px 22px',
                  borderRadius: '10px',
                  fontSize: '24px',
                },
              },
              '▶',
            ),
          ],
        )
      }
      return h('iframe', {
        src: `https://www.youtube-nocookie.com/embed/${props.videoId}${playing.value ? '?autoplay=1' : ''}`,
        title: 'YouTube video',
        loading: playing.value ? undefined : 'lazy',
        allow: 'autoplay; encrypted-media; picture-in-picture',
        allowfullscreen: true,
        tabindex: props.builder ? -1 : undefined,
        style,
      })
    }
  },
})

export const renderYouTube = (
  context: ISiteContext,
  component: IComponent,
  builder = false,
) => {
  const { url, thumbnail } = youtubeInputs(context, component)
  const videoId = parseYouTubeId(url)
  if (!videoId) {
    return builder
      ? h(
          'div',
          {
            style: {
              display: 'grid',
              placeItems: 'center',
              height: '100%',
              background: '#181818',
              color: 'white',
              pointerEvents: 'none',
            },
          },
          'YouTube',
        )
      : null
  }
  return h(YouTubePlayer, { key: videoId, videoId, thumbnail, builder })
}
