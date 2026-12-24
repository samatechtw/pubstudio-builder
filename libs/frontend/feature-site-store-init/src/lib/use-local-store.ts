import { restoreSiteHelper } from '@pubstudio/frontend/data-access-command'
import { store, WebStore } from '@pubstudio/frontend/data-access-web-store'
import { serializeEditor, storeSite } from '@pubstudio/frontend/util-site-store'
import {
  IEditorContext,
  ISite,
  ISiteRestore,
  ISiteStore,
  IStoredSite,
  SiteSaveState,
} from '@pubstudio/shared/type-site'
import { ref } from 'vue'

type StoreKey = keyof Pick<WebStore, 'site' | 'scratchSite'>

let _storeName: StoreKey

const localContentChanged = (before: IStoredSite, after: IStoredSite) =>
  before.defaults !== after.defaults ||
  before.context !== after.context ||
  before.pages !== after.pages ||
  before.pageOrder !== after.pageOrder

export const refreshScratchSite = (): ISiteRestore | undefined => {
  const previous = { ...store.scratchSite.getSite.value }
  store.scratchSite.refreshData()
  const current = store.scratchSite.getSite.value
  return localContentChanged(previous, current) ? restoreSiteHelper(current) : undefined
}

export const useLocalStore = (storeName?: StoreKey): ISiteStore => {
  const siteId = ref(storeName === 'scratchSite' ? 'scratch' : '')

  // `storeName` must be included the first time `useLocalStore` is called
  if (storeName) {
    _storeName = storeName
  }

  const initialize = async () => {
    // No async initialization needed
    return undefined
  }

  const saveState = ref(SiteSaveState.Saved)
  const lastSavedAt = ref<number>()

  const save = async (site: ISite) => {
    const stored = storeSite(site)
    const current = store[_storeName].getSite.value
    stored.content_updated_at = localContentChanged(current, stored)
      ? Date.now()
      : current.content_updated_at
    store[_storeName].setSite(stored)
    lastSavedAt.value = Date.now()
  }
  const saveEditor = async (editor: IEditorContext) => {
    const serialized = serializeEditor(editor)
    store[_storeName].setEditor(serialized ? JSON.stringify(serialized) : null)
  }
  const restore = async (updateKey?: number): Promise<ISiteRestore | undefined> => {
    store[_storeName].refreshData()
    const restored = restoreSiteHelper(store[_storeName].getSite.value)
    if (updateKey && restored.site.content_updated_at === updateKey) {
      return undefined
    }
    return restored
  }
  const setUpdateKey = (_key: string | undefined) => {
    // No update key used in local store
  }

  return {
    siteId,
    saveState,
    saveError: ref(),
    lastSavedAt,
    initialize,
    save,
    saveEditor,
    restore,
    setUpdateKey,
  }
}
