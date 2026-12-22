import { LANG_STORAGE_ID } from '@pubstudio/frontend/util-defaults'
import { ISite } from '@pubstudio/shared/type-site'

export const loadSiteLanguage = (site: ISite) => {
  const preference = localStorage.getItem(LANG_STORAGE_ID)
  const lang = (
    preference ||
    navigator.languages?.[0] ||
    navigator.language ||
    'en'
  ).toLowerCase()
  const tags = Object.keys(site.context.i18n)
  const match = (code: string) => tags.find((tag) => tag.toLowerCase() === code)
  const supported = match(lang) ?? match(lang.split('-')[0])
  if (supported || preference) {
    site.context.activeI18n = supported ?? preference ?? undefined
  }
}
