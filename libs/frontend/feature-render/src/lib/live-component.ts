import {
  IContent,
  RenderModeType,
  renderVueComponent,
  renderYouTube,
} from '@pubstudio/frontend/util-render'
import { RouterLink } from '@pubstudio/frontend/util-router'
import { getSiteRouter } from '@pubstudio/frontend/util-runtime'
import { IComponent, IPage, ISite } from '@pubstudio/shared/type-site'
import {
  computed,
  defineComponent,
  h,
  inject,
  Ref,
  onMounted,
  watch,
  PropType,
  toRefs,
} from 'vue'
import { registerCustomEvents, removeListeners } from './custom-event-handlers'
import { computePropsContent } from './render'
import { computeEvents } from './render-helpers'

export interface ILiveComponentProps {
  site: ISite
  component: IComponent
  renderMode: RenderModeType
}

export const LiveComponent = defineComponent({
  props: {
    site: {
      type: Object as PropType<ISite>,
      required: true,
    },
    component: {
      type: Object as PropType<IComponent>,
      required: true,
    },
    renderMode: {
      type: String as PropType<RenderModeType>,
      required: true,
    },
  },
  setup(props: ILiveComponentProps) {
    const { site, component, renderMode } = toRefs(props)
    // Static rendering and hydration use plain anchors. Register events only after mount.
    const isStatic = renderMode.value === 'static'
    const activePage = isStatic ? inject<Ref<IPage | undefined>>('staticPage') : undefined
    const router = isStatic ? undefined : getSiteRouter()

    const events = computed(() => computeEvents(site.value, component.value))
    onMounted(() => {
      watch(
        () => events.value.custom,
        (custom, previous, onCleanup) => {
          const current = component.value
          onCleanup(() => removeListeners(current))
          registerCustomEvents(site.value, current, custom, !previous)
        },
        { immediate: true, deep: true, flush: 'post' },
      )
    })
    return () => {
      const { content, props } = computePropsContent(
        site.value,
        component.value,
        renderMode.value,
        events.value.native,
      )

      if (component.value.tag === 'youtube') {
        return h('div', props, [renderYouTube(site.value.context, component.value)])
      }

      let renderProps = props
      let children: IContent
      let tag = component.value.tag

      if (typeof content === 'string') {
        // `innerHTML` should not exist in `props` when content (children) is a
        // non-string value because Vue will use whatever value it contains to
        // render components when using `h()`.
        renderProps = { ...props, innerHTML: content }

        // Vue render function requires a tag, and we don't want two layers of <svg>
        if (tag === 'svg' && content.includes('<svg')) {
          tag = 'div'
        }
      } else {
        children = content
      }
      if (tag === 'a') {
        if (!router) {
          // Plain anchor, full-page navigation for prerender/hydration
          const href = String(props.href ?? '')
          const path =
            href.split(/[?#]/)[0].replace(/\/+$/, '') || site.value.defaults.homePage
          const active =
            href.startsWith('/') &&
            !href.startsWith('//') &&
            path === activePage?.value?.route
          const classes = active
            ? 'router-link router-link-active router-link-exact-active'
            : 'router-link'
          return h('a', { ...renderProps, class: [props.class, classes] }, children)
        }
        const path = router.pathTransform((props.href as string) ?? '')
        const { href, ...otherProps } = renderProps
        const linkProps = {
          ...otherProps,
          to: { path },
          routerOverride: router,
          // oxlint-disable-next-line typescript/no-explicit-any
        } as Record<string, any>
        return h(RouterLink, linkProps, () => children)
      } else if (tag === 'vue') {
        return renderVueComponent(site.value.context, component.value, renderProps)
      }
      return h(tag as string, renderProps, children)
    }
  },
})
