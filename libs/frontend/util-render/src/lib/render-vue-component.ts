import { ManagedVue } from './managed-vue'
import { resolveComponent } from '@pubstudio/frontend/util-resolve'
import { IComponent, ISiteContext } from '@pubstudio/shared/type-site'
import { h, VNode } from 'vue'
import { computeInputs } from './compute-inputs'

export const renderVueComponent = (
  context: ISiteContext,
  component: IComponent,
  renderProps: Record<string, unknown>,
): VNode => {
  const inputs = computeInputs(
    context,
    component,
    resolveComponent(context, component.customSourceId),
    {},
  )
  const { managedKey, ...props } = inputs
  const pin = typeof managedKey === 'string' && context.vueComponents?.[managedKey]
  return pin
    ? h(ManagedVue, { ...renderProps, pin, inputs: props })
    : h('div', renderProps)
}
