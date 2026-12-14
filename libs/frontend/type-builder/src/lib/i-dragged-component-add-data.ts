export enum BuilderDragDataType {
  BuiltinComponent = 'builtin',
  VueComponent = 'vue',
  CustomComponent = 'custom',
  ImageAsset = 'imageAsset',
  LinkAsset = 'linkAsset',
}

export type IDraggedComponentAddData =
  | {
      id: string
      type: Exclude<BuilderDragDataType, BuilderDragDataType.VueComponent>
      content?: string
    }
  | {
      id: string
      type: BuilderDragDataType.VueComponent
      insert: (parentId: string, parentIndex: number) => void
    }
