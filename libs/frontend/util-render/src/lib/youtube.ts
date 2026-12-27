import { resolveComponent } from '@pubstudio/frontend/util-resolve'
import { IComponent, ISiteContext } from '@pubstudio/shared/type-site'
import { defineComponent, h, ref } from 'vue'
import { computeInputs } from './compute-inputs'

export const isYouTubeId = (value: unknown): value is string =>
  typeof value === 'string' && /^[\w-]{11}$/.test(value)

export const youtubeInputs = (context: ISiteContext, component: IComponent) => {
  const source = resolveComponent(context, component.customSourceId)
  const { videoId, thumbnail } = computeInputs(context, component, source, {})
  return {
    videoId: isYouTubeId(videoId) ? videoId : '',
    thumbnail: typeof thumbnail === 'string' ? thumbnail.trim() : '',
  }
}

const fill = { display: 'block', width: '100%', height: '100%', border: '0' }
const playStyle = {
  gridArea: '1 / 1',
  background: '#000b',
  color: 'white',
  padding: '8px 22px',
  borderRadius: '10px',
  fontSize: '24px',
}

const iframe = (videoId: string, { builder = false, autoplay = false }) =>
  h('iframe', {
    src: `https://www.youtube-nocookie.com/embed/${videoId}${autoplay ? '?autoplay=1' : ''}`,
    title: 'YouTube video',
    loading: autoplay ? undefined : 'lazy',
    allow: 'autoplay; encrypted-media; picture-in-picture',
    allowfullscreen: true,
    tabindex: builder ? -1 : undefined,
    style: { ...fill, pointerEvents: builder ? 'none' : undefined },
  })

const YouTubeThumbnail = defineComponent({
  props: {
    videoId: { type: String, required: true },
    thumbnail: { type: String, required: true },
    builder: Boolean,
  },
  setup(props) {
    const playing = ref(false)
    return () => {
      if (playing.value) {
        return iframe(props.videoId, { autoplay: true })
      }
      const style = {
        ...fill,
        display: 'grid',
        placeItems: 'center',
        gridTemplate: '100% / 100%',
        cursor: 'pointer',
        padding: '0',
        pointerEvents: props.builder ? 'none' : undefined,
      }
      return h(
        'button',
        {
          type: 'button',
          'aria-label': 'Play YouTube video',
          disabled: props.builder,
          style,
          onClick: () => (playing.value = true),
        },
        [
          h('img', {
            src: props.thumbnail,
            alt: '',
            style: { ...fill, gridArea: '1 / 1', objectFit: 'cover' },
          }),
          h('span', { style: playStyle }, '▶'),
        ],
      )
    }
  },
})

export const renderYouTube = (
  context: ISiteContext,
  component: IComponent,
  builder = false,
) => {
  const { videoId, thumbnail } = youtubeInputs(context, component)
  if (!videoId) {
    if (!builder) {
      return null
    }
    const style = {
      display: 'grid',
      placeItems: 'center',
      height: '100%',
      background: '#181818',
      color: 'white',
      pointerEvents: 'none',
    }
    return h('div', { style }, 'YouTube')
  }
  return thumbnail
    ? h(YouTubeThumbnail, { key: videoId, videoId, thumbnail, builder })
    : iframe(videoId, { builder })
}
