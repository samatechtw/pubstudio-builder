import {
  IContent,
  IPropsContent,
  lineClampStyle,
  renderChildren,
  RenderModeType,
} from '@pubstudio/frontend/util-render'
import { IComponent, IEventCollection, ISite } from '@pubstudio/shared/type-site'
import { h, VNode } from 'vue'
import { computeAttrsInputsMixins } from './compute-attrs-inputs-mixins'
import { LiveComponent } from './live-component'
import { parseI18n } from './render-helpers'

export const computePropsContent = (
  site: ISite,
  component: IComponent,
  renderMode: RenderModeType,
  nativeEvents: IEventCollection['native'],
): IPropsContent => {
  const data = computeAttrsInputsMixins(site.context, component, { renderMode })

  const active = site.context.activeI18n ?? 'en'

  const children = renderChildren(site.context, component)
  const content: IContent = children?.length
    ? children.map((child) => renderComponent(site, child, renderMode))
    : parseI18n(site.context, component, active, data.content)

  const props = {
    ...data.attrs,
    ...nativeEvents,
    class: data.mixins.concat(component.id),
    id: component.id,
  }

  if (typeof content === 'string' && content && component.tag !== 'svg') {
    props.class.push('pm-content')
  }

  if (data.maxLines && typeof content === 'string' && content) {
    return {
      props,
      content: [h('span', { style: lineClampStyle(data.maxLines), innerHTML: content })],
    }
  }
  return {
    content,
    props,
  }
}

export const renderComponent = (
  site: ISite,
  component: IComponent,
  renderMode: RenderModeType,
): VNode | undefined => {
  if (component.state?.hide) {
    return undefined
  }
  return h(LiveComponent, {
    key: component.id,
    site,
    component,
    renderMode,
  })
}
