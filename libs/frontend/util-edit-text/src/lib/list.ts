import { liftListItem, wrapInList } from 'prosemirror-schema-list'
import { Command, EditorState } from 'prosemirror-state'

export type ListType = 'bullet_list' | 'ordered_list'

export const selectedList = (state: EditorState) => {
  const { $from, $to } = state.selection
  for (let depth = $from.sharedDepth($to.pos); depth > 0; depth--) {
    const type = $from.node(depth).type.name
    if (type === 'bullet_list' || type === 'ordered_list') {
      return { type, pos: $from.before(depth) } as const
    }
  }
}

export const toggleList =
  (type: ListType): Command =>
  (state, dispatch) => {
    const list = selectedList(state)
    const { nodes } = state.schema
    if (!list) {
      return wrapInList(nodes[type])(state, dispatch)
    }
    if (list.type === type) {
      return liftListItem(nodes.list_item)(state, dispatch)
    }

    dispatch?.(state.tr.setNodeMarkup(list.pos, nodes[type]))
    return true
  }
