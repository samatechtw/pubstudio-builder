import { resetRuntimeContext } from '@pubstudio/frontend/util-runtime'
import { IComponent, ISite } from '@pubstudio/shared/type-site'
import { computed, ComputedRef, Ref, ref, watch } from 'vue'

export interface IBuilderContext {
  buildContentWindowSize: Ref<ISize>
  hoveredComponentIdInComponentTree: Ref<string | undefined>
  useHighlightedSourceId: (
    site: Ref<ISite>,
    root: Ref<IComponent | undefined>,
  ) => ComputedRef<string | undefined>
  buildDndState: Ref<IBuildDndState | undefined>
  rightMenuFocused: Ref<boolean>
  shiftPressed: Ref<boolean>
  prosemirrorFocused: Ref<boolean>
}

interface ISize {
  width: number
  height: number
}

export interface IBuildDndState {
  hoverSelf: boolean
  hoverTop: boolean
  hoverRight: boolean
  hoverBottom: boolean
  hoverLeft: boolean
  hoverCmpId: string
  hoverCmpParentIsRow: boolean
}

export type EventHandler = (e: Event) => void

export const builderContext: IBuilderContext = {
  buildContentWindowSize: ref<ISize>({ width: 0, height: 0 }),
  hoveredComponentIdInComponentTree: ref<string>(),
  useHighlightedSourceId(site, root) {
    const hover = builderContext.hoveredComponentIdInComponentTree
    watch(root, () => {
      hover.value = undefined
    })
    return computed(() => {
      const hoveredId = hover.value
      if (hoveredId && site.value.context.customComponentIds.has(hoveredId)) {
        return hoveredId
      }
      const selected = site.value.editor?.selectedComponent
      if (!selected?.customSourceId) {
        return undefined
      }
      let parent = selected
      while (parent.parent) {
        parent = parent.parent
      }
      return parent.id === root.value?.id ? selected.customSourceId : undefined
    })
  },
  buildDndState: ref<IBuildDndState>(),
  rightMenuFocused: ref(false),
  shiftPressed: ref(false),
  prosemirrorFocused: ref(false),
}

export const resetBuilderContext = () => {
  // We shouldn't reset `buildContentWindowSize` here. The height of build content window
  // will be re-calculated by resize observer.
  builderContext.hoveredComponentIdInComponentTree.value = undefined
  builderContext.buildDndState.value = undefined
  builderContext.rightMenuFocused.value = false
  builderContext.prosemirrorFocused.value = false
  resetRuntimeContext()
}
