import { shallowRef } from 'vue'

export const hoveredComponentArgId = shallowRef<string>()
export const componentPicker = shallowRef<(id: string) => void>()

export const pickComponent = (id: string) => {
  const pick = componentPicker.value
  componentPicker.value = undefined
  pick?.(id)
}
