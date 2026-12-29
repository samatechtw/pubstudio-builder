import { computeInputs } from '@pubstudio/frontend/util-render'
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
  ISiteContext,
} from '@pubstudio/shared/type-site'
import { Parser } from 'htmlparser2'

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
        if (!Number.isInteger(ms) || ms <= 0 || ms > 2147483647) {
          continue
        }
        params = { ...params, interval: { ...interval, value: String(ms) } }
      }
      events.custom[name] = [eventHandler, params]
    }
  }
  return events
}

export const i18nVarRegex = /\$\{(.*?)\}/g

const escapeText = (value: unknown) =>
  String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

export const parseI18n = (
  context: ISiteContext,
  component: IComponent,
  lang: string,
  content: string | undefined,
): string | undefined => {
  if (!content?.includes('${')) {
    return content
  }

  const { i18n } = context
  let inputs: Record<string, unknown> | undefined
  const replaceToken = (token: string, key: string) => {
    const translation = i18n[lang]?.[key] ?? i18n.en?.[key]
    if (typeof translation === 'string') {
      return translation
    }

    inputs ??= computeInputs(
      context,
      component,
      resolveComponent(context, component.customSourceId),
      {},
    )
    const value = Object.hasOwn(inputs, key) ? inputs[key] : undefined
    return value == null ? token : escapeText(value)
  }
  if (!content.includes('<')) {
    return content.replace(i18nVarRegex, replaceToken)
  }

  // Copy markup verbatim, including attributes and comments.
  let result = ''
  let offset = 0
  let skipText = false
  const parser = new Parser(
    {
      onopentagname(name) {
        skipText = name === 'script' || name === 'style'
      },
      onclosetag() {
        skipText = false
      },
      ontext(text) {
        if (skipText || !text.includes('${')) {
          return
        }
        result +=
          content.slice(offset, parser.startIndex) +
          text.replace(i18nVarRegex, replaceToken)
        offset = parser.endIndex + 1
      },
    },
    { decodeEntities: false },
  )
  parser.end(content)
  return result + content.slice(offset)
}
