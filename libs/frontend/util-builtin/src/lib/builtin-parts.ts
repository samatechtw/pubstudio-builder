import { IComponent, IRawStyle } from '@pubstudio/shared/type-site'
import { carouselTrack } from './components/builtin-image-carousel'

export interface IBuiltinPart {
  role: string
  editorStyle?: IRawStyle
  actions?: { label: string; create: () => IComponent }[]
}

const parts = new Map([carouselTrack].map((part) => [part.role, part]))

export const builtinPart = (role: unknown): IBuiltinPart | undefined =>
  typeof role === 'string' ? parts.get(role) : undefined
