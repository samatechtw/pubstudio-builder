import { resolveComponent } from '@pubstudio/frontend/util-resolve'
import { ISetComponentEditorEventData } from '@pubstudio/shared/type-command-data'
import {
  EditorEventName,
  IComponent,
  IEditorEvent,
  ISite,
} from '@pubstudio/shared/type-site'
import {
  registerComponentEditorEvents,
  removeEditorEvents,
} from '../editor-event-handlers'
import { setSelectedComponent } from '../set-selected-component'

const setEvents = (
  site: ISite,
  component: IComponent | undefined,
  oldEvent: IEditorEvent | undefined,
  newEvent: IEditorEvent | undefined,
) => {
  if (!component) {
    return
  }
  const events = { ...component.editorEvents }
  if (oldEvent) {
    delete events[oldEvent.name as EditorEventName]
  }
  if (newEvent) {
    events[newEvent.name as EditorEventName] = newEvent
  }
  component.editorEvents = Object.keys(events).length ? events : undefined
  removeEditorEvents(site, component)
  registerComponentEditorEvents(site, component)
}

export const applySetComponentEditorEvent = (
  site: ISite,
  data: ISetComponentEditorEventData,
) => {
  const { componentId, oldEvent, newEvent } = data
  const component = resolveComponent(site.context, componentId)
  setEvents(site, component, oldEvent, newEvent)
  // Select edited component for redo
  setSelectedComponent(site, component)
}

export const undoSetComponentEditorEvent = (
  site: ISite,
  data: ISetComponentEditorEventData,
) => {
  const { componentId, oldEvent, newEvent } = data
  const component = resolveComponent(site.context, componentId)
  setEvents(site, component, newEvent, oldEvent)
  // Select edited component for undo
  setSelectedComponent(site, component)
}
