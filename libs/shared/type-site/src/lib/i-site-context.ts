import { IBreakpoint } from './i-breakpoint'
import { IBehavior, IComponent } from './i-component'
import { IGlobalStyle, IStyle } from './i-style'
import { ITheme } from './i-theme'

export type ITranslations = Record<string, string>

export interface IVueEmbedBundle {
  key: string
  versionId: number
  js: string
  css?: string | null
  manifest: {
    schemaVersion: 1
    displayName: string
    props: Record<
      string,
      {
        type: 'string' | 'number' | 'boolean'
        label?: string
        required?: boolean
        default?: string | number | boolean
      }
    >
  }
}

export interface ISiteContext {
  vueComponents?: Record<string, IVueEmbedBundle>
  namespace: string
  nextId: number
  components: Record<string, IComponent>
  globalStyles: Record<string, IGlobalStyle>
  styles: Record<string, IStyle>
  styleOrder: string[]
  // Definition roots, stored in `components` as parentless roots outside every page
  customComponentIds: Set<string>
  behaviors: Record<string, IBehavior>
  theme: ITheme
  breakpoints: Record<string, IBreakpoint>
  i18n: Record<string, ITranslations>
  activeI18n?: string
}
