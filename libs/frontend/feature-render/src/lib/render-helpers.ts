import {
  getInput,
  NativeEvents,
  resolveComponent,
} from '@pubstudio/frontend/util-resolve'
import { triggerEventBehaviors } from '@pubstudio/frontend/util-runtime'
import {
  ComponentEventTypeType,
  IComponent,
  IEventCollection,
  ISite,
  ITranslations,
} from '@pubstudio/shared/type-site'

export const computeEvents = (site: ISite, component: IComponent): IEventCollection => {
  const events: IEventCollection = {
    native: {},
    custom: {},
  }
  const customCmp = resolveComponent(site.context, component.customSourceId)
  const allEvents = [
    ...Object.values(customCmp?.events ?? {}),
    ...Object.values(component.events ?? {}),
  ]

  for (const event of allEvents) {
    const nativeEventName = NativeEvents[event.name]

    const eventHandler = (e: Event | undefined) => {
      triggerEventBehaviors(event.behaviors, site, component, e)
    }

    if (nativeEventName) {
      events.native[nativeEventName] = eventHandler
    } else {
      const name = event.name as ComponentEventTypeType
      let params = event.eventParams
      const interval = params?.interval
      if (
        name === 'periodic' &&
        typeof interval?.value === 'string' &&
        interval.value.startsWith('$')
      ) {
        const key = interval.value.slice(1)
        const ms = Number(getInput(component, key) ?? getInput(customCmp, key))
        if (!Number.isInteger(ms) || ms <= 0 || ms > 2147483647) continue
        params = { ...params, interval: { ...interval, value: String(ms) } }
      }
      events.custom[name] = [eventHandler, params]
    }
  }
  return events
}

export const i18nVarRegex = /\$\{(.*?)\}/g

export const parseI18n = (
  i18n: Record<string, ITranslations>,
  lang: string,
  content: string | undefined,
): string | undefined => {
  if (!content) {
    return content
  }
  return content.replace(i18nVarRegex, (_, variable: string) => {
    const val = i18n[lang]?.[variable] || i18n['en']?.[variable]
    return val ?? content
  })
}
