import { IComponent, IEditorContext, IRawStyle } from '@pubstudio/shared/type-site'
import { navParts } from './components/builtin-nav-menu'
import { carouselTrack } from './components/builtin-image-carousel'

export interface IBuiltinPart {
  role: string
  editorStyle?: IRawStyle | ((item: IComponent, editor?: IEditorContext) => IRawStyle)
  actions?: { label: string; create: () => IComponent }[]
}

const parts = new Map([carouselTrack, ...navParts].map((part) => [part.role, part]))

export const builtinPart = (role: unknown): IBuiltinPart | undefined =>
  typeof role === 'string' ? parts.get(role) : undefined
