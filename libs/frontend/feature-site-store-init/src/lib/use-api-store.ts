import { useLocalSiteApi, usePlatformSiteApi } from '@pubstudio/frontend/data-access-api'
import {
  restoreSiteError,
  restoreSiteHelper,
} from '@pubstudio/frontend/data-access-command'
import { ApiInjectionKey } from '@pubstudio/frontend/data-access-injection'
import { GetSiteVersionFn, useSiteApi } from '@pubstudio/frontend/data-access-site-api'
import {
  setLocalContentUpdatedAt,
  store,
} from '@pubstudio/frontend/data-access-web-store'
import { parseApiErrorKey, PSApi, toApiError } from '@pubstudio/frontend/util-api'
import { builderConfig, resolveSiteServerAddress } from '@pubstudio/frontend/util-config'
import { setCollaborationClientId } from '@pubstudio/frontend/util-ids'
import {
  applyAcceptedOperations,
  applyWireCommands,
  diffStoredSites,
  serializeEditor,
  storeSite,
} from '@pubstudio/frontend/util-site-store'
import { IApiError } from '@pubstudio/shared/type-api'
import {
  IUpdateSiteApiRequest,
  IUpdateSiteApiResponse,
} from '@pubstudio/shared/type-api-site-sites'
import {
  CollaborationServerMessage,
  IAcceptedOperation,
  collaborationProtocolVersion,
  ICommandBatch,
  IOperationsResponse,
  ISubmitBatchResponse,
  WireCommand,
} from '@pubstudio/shared/type-command'
import {
  IEditorContext,
  ISite,
  ISiteRestore,
  ISiteSaveOptions,
  ISiteStore,
  ISiteStoreInitializeResult,
  IStoredSite,
  SiteSaveState,
} from '@pubstudio/shared/type-site'
import { plainResponseInterceptors } from '@pubstudio/shared/util-web-site-api'
import { computed, inject, Ref, ref, watch } from 'vue'
import { SiteSaveAlert, siteSaveAlert } from './site-save-alert'

export interface IUseApiStoreProps {
  siteId: string
  siteApiUrl?: string
  authBypassToken?: Ref<string>
}

interface IPersistedPending {
  commands: WireCommand[]
  batch?: ICommandBatch
}

type PrivateState = Pick<IStoredSite, 'editor' | 'history'>

const documentSections = [
  'name',
  'version',
  'context',
  'defaults',
  'pages',
  'pageOrder',
] as const

const randomId = (): string => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

// Suffixed onto every generated site ID, so it must not contain `-` (see `parseNamespace`)
const makeClientId = (): string => randomId().replace(/-/g, '').slice(0, 10)

const makeWebSocketUrl = (baseUrl: string, path: string): string => {
  const url = new URL(path, baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  return url.toString()
}

// Reject HMR for the API store. Revision/pending state are module-local.
if (import.meta.hot) {
  import.meta.hot.accept(() => {
    import.meta.hot?.invalidate('Reject HMR for API store')
  })
}

export const useApiStore = (props: IUseApiStoreProps): ISiteStore => {
  const platformApi = inject(ApiInjectionKey) as PSApi
  const siteId = ref(props.siteId)
  const saveError = ref<IApiError>()
  const lastSavedAt = ref<number>()
  const contentDirty = ref(false)
  const requestInFlight = ref(false)
  let saveTimer: ReturnType<typeof setTimeout> | undefined
  let getFn: GetSiteVersionFn
  let updateFn: (
    siteId: string,
    payload: IUpdateSiteApiRequest,
  ) => Promise<IUpdateSiteApiResponse>
  let submitFn: (siteId: string, batch: ICommandBatch) => Promise<ISubmitBatchResponse>
  let operationsFn: (
    siteId: string,
    afterRevision: number,
  ) => Promise<IOperationsResponse>
  // Canonical server document at `apiSnapshot.revision`
  let apiSnapshot: IStoredSite | undefined
  // Canonical document plus this tab's unacknowledged edits and private editor state
  let pendingSnapshot: IStoredSite | undefined
  let pendingBatch: ICommandBatch | undefined
  let outboundPaused = false
  // Undo history from the last time this tab had no unsaved edits. Edits discarded by a
  // conflict take their history with them, or undoing them would revert accepted work.
  let cleanHistory: string | null | undefined
  let syncPromise: Promise<void> | undefined
  let updatePromise: Promise<void> | undefined
  let snapshotRefreshRequired = false
  // The canvas may still show the previous snapshot during a rich-text edit.
  let canvasSnapshot: IStoredSite | undefined
  let loadedVersionId: string | undefined
  let snapshotOnly = false
  let clientId = ''
  let collaborationUrl: string | undefined
  let collaborationToken: Ref<string | null> | undefined
  let collaborationSocket: WebSocket | undefined
  let rejectedToken: string | undefined
  let stopWaitingForToken: (() => void) | undefined
  let reconnectTimer: ReturnType<typeof setTimeout> | undefined
  let reconnectAttempt = 0
  let retryAttempt = 0
  let retryWrite: (() => Promise<void>) | undefined
  let ownSnapshotRevision: number | undefined
  let socketWanted = false
  let socketMessages = Promise.resolve()
  const collaborationListeners = new Set<() => void>()

  const session = () =>
    typeof sessionStorage === 'undefined' ? undefined : sessionStorage
  const key = (suffix: string) => `pubstudio:collaboration:${siteId.value}:${suffix}`

  const readSession = <T>(suffix: string): T | undefined => {
    try {
      const value = session()?.getItem(key(suffix))
      return value ? JSON.parse(value) : undefined
    } catch {
      return undefined
    }
  }

  const writeSession = (suffix: string, value: unknown): boolean => {
    try {
      session()?.setItem(key(suffix), JSON.stringify(value))
      return true
    } catch (e) {
      console.log(`Collaboration session write failed (${suffix}):`, e)
      return false
    }
  }

  const removeSession = (suffix: string) => session()?.removeItem(key(suffix))

  const getClientId = (): string => {
    const stored = readSession<string>('client')
    if (stored && !stored.includes('-')) {
      return stored
    }
    const created = makeClientId()
    writeSession('client', created)
    return created
  }

  const savePrivateState = (stored: IStoredSite) => {
    const history = outboundPaused ? cleanHistory : stored.history
    if (!writeSession('private', { editor: stored.editor, history })) {
      writeSession('private', { editor: stored.editor })
    }
  }

  const privateState = (): PrivateState => ({
    editor: pendingSnapshot?.editor,
    history: pendingSnapshot?.history,
  })

  // Persisted on page hide and on failed submits, so a reload resumes the interrupted
  // save. Never persisted while paused: the pending diff would then be relative to a
  // canonical document the local edits conflict with.
  const persistPending = () => {
    if (
      loadedVersionId !== 'latest' ||
      !apiSnapshot ||
      !pendingSnapshot ||
      outboundPaused
    ) {
      return
    }
    const commands = diffStoredSites(apiSnapshot, pendingSnapshot)
    if (!commands.length) {
      removeSession('pending')
      return
    }
    const value: IPersistedPending = { commands, batch: pendingBatch }
    writeSession('pending', value)
  }

  const preserveRecovery = (reason: string, commands?: WireCommand[]) => {
    if (!pendingSnapshot) {
      return
    }
    removeSession('pending')
    writeSession('recovery', {
      reason,
      saved_at: Date.now(),
      site: pendingSnapshot,
      commands: commands ?? pendingBatch?.commands,
    })
  }

  const pauseOutbound = (reason: string, commands?: WireCommand[]) => {
    outboundPaused = true
    preserveRecovery(reason, commands)
    if (pendingSnapshot) {
      savePrivateState(pendingSnapshot)
    }
  }

  const revisionOf = (stored: IStoredSite | undefined) => stored?.revision ?? 0

  const saveState = computed(() => {
    if (contentDirty.value || requestInFlight.value) {
      return SiteSaveState.Saving
    }
    return SiteSaveState.Saved
  })

  const initialize = async (): Promise<ISiteStoreInitializeResult | undefined> => {
    let serverAddress: string | undefined
    let siteVersion = builderConfig.siteFormatVersion
    if (siteId.value === 'identity') {
      const api = useLocalSiteApi(platformApi)
      siteId.value = store.user.identity.value.id
      getFn = api.getLocalSiteVersion
      updateFn = api.updateLocalSite
      submitFn = api.submitOperations
      operationsFn = api.getOperations
      if (typeof window !== 'undefined' && platformApi.baseUrl) {
        collaborationUrl = makeWebSocketUrl(
          platformApi.baseUrl,
          `local_sites/${siteId.value}/operations/ws`,
        )
        collaborationToken = platformApi.userToken
      }
    } else {
      if (props.siteApiUrl) {
        serverAddress = props.siteApiUrl
      } else {
        const { getSite } = usePlatformSiteApi(platformApi)
        const site = await getSite(siteId.value)
        serverAddress = site.site_server.address
        siteVersion = site.version
      }
      serverAddress = resolveSiteServerAddress(serverAddress)
      const apiClient = new PSApi({
        baseUrl: `${serverAddress}/api/`,
        userToken: props.authBypassToken || store.auth.token,
        responseInterceptors: [...plainResponseInterceptors],
      })
      const api = useSiteApi(apiClient)
      getFn = api.getSiteVersion
      updateFn = api.updateSite
      submitFn = api.submitOperations
      operationsFn = api.getOperations
      if (typeof window !== 'undefined') {
        collaborationUrl = makeWebSocketUrl(
          apiClient.baseUrl,
          `sites/${siteId.value}/operations/ws`,
        )
        collaborationToken = apiClient.userToken
      }
    }
    const snapshotSites: string = import.meta.env.VITE_SNAPSHOT_SITE_IDS ?? ''
    snapshotOnly = snapshotSites.split(',').some((id) => id.trim() === siteId.value)
    clientId = getClientId()
    setCollaborationClientId(clientId)
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', persistPending)
    }
    return serverAddress ? { serverAddress, siteVersion } : undefined
  }

  // The preview page reads unsaved content from here
  const updateLocalCache = (contentUpdatedAt: number | undefined) => {
    if (!pendingSnapshot) {
      return
    }
    store.site.setSite(pendingSnapshot)
    setLocalContentUpdatedAt(siteId.value, contentUpdatedAt)
  }

  const markClean = (clearPending = true) => {
    cleanHistory = pendingSnapshot?.history
    contentDirty.value = false
    pendingBatch = undefined
    if (clearPending) {
      removeSession('pending')
    }
  }

  const rebasePending = (canonical: IStoredSite, pendingCommands: WireCommand[]) => {
    try {
      return applyWireCommands(canonical, pendingCommands)
    } catch (error) {
      pauseOutbound(
        error instanceof Error ? error.message : String(error),
        pendingCommands,
      )
      saveError.value = {
        status: 409,
        code: 'CollaborationConflict',
        message: 'Remote changes conflict with unsaved work in this tab.',
      }
      throw error
    }
  }

  // Merge durable catch-up or socket operations under this tab's pending edits.
  // Any gap, compaction, or unlogged revision bump requires a snapshot reload.
  const mergeOperations = (response: IOperationsResponse): void => {
    if (!apiSnapshot) {
      return
    }
    const revision = revisionOf(apiSnapshot)
    const operations = response.operations
      .filter((operation) => operation.revision > revision)
      .sort((left, right) => left.revision - right.revision)
    const contiguous = operations.every(
      (operation, index) => operation.revision === revision + 1 + index,
    )
    if (
      response.snapshot_required ||
      response.operation_floor > revision + 1 ||
      response.current_revision < revision ||
      !contiguous ||
      revision + operations.length !== response.current_revision
    ) {
      persistPending()
      snapshotRefreshRequired = true
      return
    }
    if (!operations.length) {
      apiSnapshot.operation_floor = response.operation_floor
      apiSnapshot.content_updated_at = response.content_updated_at
      return
    }

    const previousSnapshot = pendingSnapshot
    const pendingCommands = pendingSnapshot
      ? diffStoredSites(apiSnapshot, pendingSnapshot)
      : []
    let canonical: IStoredSite
    try {
      canonical = applyAcceptedOperations(apiSnapshot, operations)
    } catch (error) {
      console.log('Operation replay failed, reloading site:', error)
      persistPending()
      snapshotRefreshRequired = true
      return
    }
    canonical.operation_floor = response.operation_floor
    canonical.content_updated_at = response.content_updated_at
    const rebased = rebasePending(canonical, pendingCommands)
    apiSnapshot = canonical
    pendingSnapshot = { ...rebased, ...privateState() }
    pendingSnapshot.content_updated_at = response.content_updated_at
    contentDirty.value =
      pendingCommands.length > 0 &&
      diffStoredSites(apiSnapshot, pendingSnapshot).length > 0
    if (!contentDirty.value) {
      markClean()
    }
    updateLocalCache(response.content_updated_at)
    if (operations.some((operation) => operation.client_id !== clientId)) {
      canvasSnapshot ??= previousSnapshot
    }
  }

  const syncOperations = (): Promise<void> => {
    if (syncPromise) {
      return syncPromise
    }
    syncPromise = (async () => {
      if (!apiSnapshot || !operationsFn) {
        return
      }
      const revision = revisionOf(apiSnapshot)
      const response = await operationsFn(siteId.value, revision)
      if (!apiSnapshot || revisionOf(apiSnapshot) !== revision) {
        return
      }
      mergeOperations(response)
    })().finally(() => {
      syncPromise = undefined
    })
    return syncPromise
  }

  const mergeSocketOperation = async (
    operation: IAcceptedOperation,
    contentUpdatedAt: number,
  ) => {
    if (!apiSnapshot || operation.revision <= revisionOf(apiSnapshot)) {
      return
    }
    if (operation.revision !== revisionOf(apiSnapshot) + 1) {
      await syncOperations()
      return
    }
    mergeOperations({
      current_revision: operation.revision,
      operation_floor: apiSnapshot.operation_floor ?? 0,
      content_updated_at: contentUpdatedAt,
      operations: [operation],
      snapshot_required: false,
    })
  }

  const notifyCollaboration = () => {
    if (!canvasSnapshot && !snapshotRefreshRequired) {
      return
    }
    for (const listener of collaborationListeners) {
      listener()
    }
  }

  const handleSocketMessage = async (message: CollaborationServerMessage) => {
    switch (message.type) {
      case 'authenticated':
        reconnectAttempt = 0
        // The server streams durable catch-up before its revision acknowledgement.
        // A write that failed while disconnected is retried as soon as the socket is back
        if (retryWrite && !outboundPaused) {
          startSaveTimer(0, retryWrite)
        }
        break
      case 'operation':
        await mergeSocketOperation(message.operation, message.content_updated_at)
        break
      case 'revision':
        if (
          apiSnapshot &&
          (message.current_revision > revisionOf(apiSnapshot) ||
            message.operation_floor > revisionOf(apiSnapshot) + 1)
        ) {
          await syncOperations()
        }
        break
      case 'snapshot_reset':
        // Let an in-flight full save record its revision, then ignore this tab's own reset
        await updatePromise?.catch(() => undefined)
        if (message.revision === ownSnapshotRevision) {
          ownSnapshotRevision = undefined
          break
        }
        persistPending()
        snapshotRefreshRequired = true
        break
      case 'error':
        console.log(`Collaboration socket error (${message.code}): ${message.message}`)
        break
    }
    notifyCollaboration()
  }

  const scheduleReconnect = () => {
    if (!socketWanted || reconnectTimer || typeof window === 'undefined') {
      return
    }
    const delay = Math.min(30_000, 500 * 2 ** reconnectAttempt) + Math.random() * 250
    reconnectAttempt += 1
    reconnectTimer = setTimeout(() => {
      reconnectTimer = undefined
      connectCollaboration()
    }, delay)
  }

  const connectCollaboration = () => {
    socketWanted = loadedVersionId === 'latest' && collaborationListeners.size > 0
    if (
      snapshotOnly ||
      !socketWanted ||
      !collaborationUrl ||
      !collaborationToken ||
      stopWaitingForToken ||
      typeof WebSocket === 'undefined' ||
      collaborationSocket?.readyState === WebSocket.CONNECTING ||
      collaborationSocket?.readyState === WebSocket.OPEN
    ) {
      return
    }
    const token = collaborationToken.value
    if (!token || token === rejectedToken) {
      stopWaitingForToken = watch(
        collaborationToken,
        () => {
          stopWaitingForToken = undefined
          connectCollaboration()
        },
        { once: true },
      )
      return
    }
    rejectedToken = undefined

    const socket = new WebSocket(collaborationUrl)
    collaborationSocket = socket
    socket.onopen = () => {
      socket.send(
        JSON.stringify({
          type: 'authenticate',
          token,
          after_revision: revisionOf(apiSnapshot),
          reconnect: reconnectAttempt > 0,
        }),
      )
    }
    socket.onmessage = (event) => {
      let message: CollaborationServerMessage
      try {
        message = JSON.parse(String(event.data)) as CollaborationServerMessage
      } catch (error) {
        console.log('Invalid collaboration socket message:', error)
        return
      }
      // Record rejection before close, even if earlier operations are still queued.
      if (
        collaborationSocket === socket &&
        message.type === 'error' &&
        message.code === 'InvalidAuth'
      ) {
        rejectedToken = token
      }
      socketMessages = socketMessages
        .catch(() => undefined)
        .then(() => {
          if (collaborationSocket === socket) {
            return handleSocketMessage(message)
          }
        })
        .catch((error) => console.log('Collaboration socket sync failed:', error))
    }
    socket.onclose = () => {
      if (collaborationSocket !== socket) {
        return
      }
      collaborationSocket = undefined
      scheduleReconnect()
    }
  }

  const disconnectCollaboration = () => {
    socketWanted = false
    stopWaitingForToken?.()
    stopWaitingForToken = undefined
    if (reconnectTimer) {
      clearTimeout(reconnectTimer)
      reconnectTimer = undefined
    }
    const socket = collaborationSocket
    collaborationSocket = undefined
    if (socket) {
      socket.onopen = null
      socket.onmessage = null
      socket.onclose = null
      socket.close()
    }
  }

  const subscribeCollaboration = (listener: () => void) => {
    collaborationListeners.add(listener)
    connectCollaboration()
    return () => {
      collaborationListeners.delete(listener)
      if (!collaborationListeners.size) {
        disconnectCollaboration()
      }
    }
  }

  const recordSaveError = (error: unknown, retry: () => Promise<void>) => {
    const apiError = toApiError(error) ?? {
      status: 0,
      code: 'CollaborationNetworkError',
      message: error instanceof Error ? error.message : String(error),
    }
    // rebasePending already recorded the focused 409 and recovery snapshot
    if (!(outboundPaused && saveError.value?.code === 'CollaborationConflict')) {
      saveError.value = apiError
    }
    if (apiError.status === 409 || apiError.code === 'CollaborationConflict') {
      pauseOutbound(apiError.message ?? apiError.code)
    } else {
      persistPending()
      // Network failures and server errors are retried with backoff
      if (apiError.status === 0 || apiError.status >= 500) {
        retryWrite = retry
        startSaveTimer(Math.min(30_000, 1000 * 2 ** retryAttempt), retry)
        retryAttempt += 1
      }
    }
  }

  const markSaved = () => {
    lastSavedAt.value = Date.now()
    retryAttempt = 0
    retryWrite = undefined
  }

  const submitPending = async () => {
    if (!apiSnapshot || !pendingSnapshot || outboundPaused) {
      return
    }
    if (snapshotOnly) {
      return replaceSnapshot(revisionOf(apiSnapshot))
    }
    saveError.value = undefined
    requestInFlight.value = true
    try {
      await syncOperations()
      if (snapshotRefreshRequired || outboundPaused || !apiSnapshot || !pendingSnapshot) {
        return
      }
      const commands = diffStoredSites(apiSnapshot, pendingSnapshot)
      if (!commands.length) {
        markClean()
        return
      }
      if (
        !pendingBatch ||
        pendingBatch.base_revision !== revisionOf(apiSnapshot) ||
        JSON.stringify(pendingBatch.commands) !== JSON.stringify(commands)
      ) {
        pendingBatch = {
          protocol_version: collaborationProtocolVersion,
          batch_id: randomId(),
          client_id: clientId,
          base_revision: revisionOf(apiSnapshot),
          commands,
        }
      }
      const result = await submitFn(siteId.value, pendingBatch)
      if (pendingSnapshot) {
        pendingSnapshot.content_updated_at = result.content_updated_at
      }
      markSaved()
      await mergeSocketOperation(result.operation, result.content_updated_at)
    } catch (error) {
      recordSaveError(error, submitPending)
    } finally {
      requestInFlight.value = false
      if (!outboundPaused) {
        notifyCollaboration()
      }
    }
  }

  // Imports, templates and site resets replace the whole document. The server bumps
  // the revision without logging operations, so other tabs reload the snapshot.
  const replaceSnapshot = async (revision: number | 'overwrite') => {
    let baseRevision = revision
    if (!pendingSnapshot) {
      return
    }
    saveError.value = undefined
    requestInFlight.value = true
    try {
      const stored = pendingSnapshot
      // Only an explicit overwrite may advance the precondition. Freeze it for retries.
      if (baseRevision === 'overwrite') {
        const latest = await getFn(siteId.value, 'latest')
        if (!latest) {
          throw new Error('Could not load the latest site revision')
        }
        baseRevision = latest.revision
      }
      const payload: IUpdateSiteApiRequest = { base_revision: baseRevision }
      for (const section of documentSections) {
        payload[section] = stored[section] ?? undefined
      }
      const result = await updateFn(siteId.value, payload)
      apiSnapshot = {
        ...stored,
        revision: result.revision,
        operation_floor: result.operation_floor ?? 0,
        content_updated_at: result.content_updated_at,
      }
      canvasSnapshot = undefined
      ownSnapshotRevision = result.revision
      snapshotRefreshRequired = result.revision === undefined
      outboundPaused = false
      if (pendingSnapshot === stored) {
        pendingSnapshot = { ...apiSnapshot }
        markClean()
      } else {
        // Edits made while the PATCH was in flight still need a batch.
        contentDirty.value = diffStoredSites(apiSnapshot, pendingSnapshot).length > 0
        if (contentDirty.value) {
          startSaveTimer(3000)
        } else {
          markClean()
        }
      }
      updateLocalCache(result.content_updated_at)
      markSaved()
    } catch (error) {
      recordSaveError(error, () => replaceSnapshot(baseRevision))
    } finally {
      requestInFlight.value = false
    }
  }

  // Writes are serialized so a debounced submit and an immediate save never race
  const enqueue = (write: () => Promise<void>): Promise<void> => {
    const run: Promise<void> = (updatePromise ?? Promise.resolve())
      .then(write)
      .finally(() => {
        if (updatePromise === run) {
          updatePromise = undefined
        }
      })
    updatePromise = run
    return run
  }

  const startSaveTimer = (timeout: number, write = submitPending) => {
    if (saveTimer) {
      clearTimeout(saveTimer)
    }
    saveTimer = setTimeout(() => {
      saveTimer = undefined
      void enqueue(write)
    }, timeout)
  }

  const save = async (site: ISite, options?: ISiteSaveOptions): Promise<void> => {
    if (!store.version.editingEnabled.value) {
      siteSaveAlert.value = SiteSaveAlert.Disabled
      return
    }
    let stored = storeSite(site)
    if (canvasSnapshot && pendingSnapshot && !options?.snapshot) {
      // Only apply changes made on the canvas. A full diff against the server
      // would undo remote edits that the editor has not displayed yet.
      const changes = diffStoredSites(canvasSnapshot, stored)
      canvasSnapshot = stored
      try {
        stored = {
          ...rebasePending(pendingSnapshot, changes),
          editor: stored.editor,
          history: stored.history,
        }
      } catch {
        pendingSnapshot = stored
        preserveRecovery('Conflicting edit while updating the canvas', changes)
        return
      }
    }
    stored.content_updated_at =
      site.content_updated_at ?? pendingSnapshot?.content_updated_at
    savePrivateState(stored)
    pendingSnapshot = stored
    updateLocalCache(Date.now())
    if (options?.snapshot || options?.immediate) {
      clearTimeout(saveTimer)
      saveTimer = undefined
    }
    if (options?.snapshot) {
      contentDirty.value = true
      const base =
        options.snapshot === 'overwrite' ? 'overwrite' : revisionOf(apiSnapshot)
      await enqueue(() => replaceSnapshot(base))
      return
    }
    // A cheap conservative check; the debounced submit computes the real diff
    contentDirty.value =
      !!apiSnapshot &&
      documentSections.some((section) => stored[section] !== apiSnapshot?.[section])
    if (!contentDirty.value) {
      return
    }
    if (options?.immediate) {
      await enqueue(submitPending)
    } else {
      startSaveTimer(3000)
    }
  }

  // Editor state and undo history are private to the tab
  const saveEditor = async (editor: IEditorContext): Promise<void> => {
    if (!store.version.editingEnabled.value) {
      return
    }
    const serialized = serializeEditor(editor)
    if (!serialized || !pendingSnapshot) {
      return
    }
    const editorValue = JSON.stringify(serialized)
    pendingSnapshot.editor = editorValue
    store.site.setEditor(editorValue)
    savePrivateState(pendingSnapshot)
  }

  const activeVersionId = () => store.version.activeVersionId.value ?? 'latest'

  const restoreFull = async (): Promise<ISiteRestore | undefined> => {
    const versionId = activeVersionId()
    if (versionId !== loadedVersionId) {
      disconnectCollaboration()
    }
    const siteData = await getFn(siteId.value, versionId)
    if (!siteData) {
      return undefined
    }
    // The editor can save more changes after a reset arrives and before it closes.
    if (snapshotRefreshRequired && versionId === loadedVersionId) {
      persistPending()
    }
    clearTimeout(saveTimer)
    saveTimer = undefined
    retryWrite = undefined
    loadedVersionId = versionId
    const data = {
      ...siteData,
      updated_at: siteData.updated_at.toString(),
      content_updated_at: siteData.content_updated_at,
      revision: siteData.revision ?? 0,
      operation_floor: siteData.operation_floor ?? 0,
    }
    const restored = restoreSiteHelper(data)
    apiSnapshot = storeSite(restored.site)
    apiSnapshot.revision = data.revision
    apiSnapshot.operation_floor = data.operation_floor
    apiSnapshot.content_updated_at = data.content_updated_at
    const privateValue = readSession<PrivateState>('private')
    pendingSnapshot = { ...apiSnapshot, ...privateValue }
    // A fresh canonical load reopens the outbound path; a persisted pending diff that
    // still conflicts is discarded into the recovery slot
    outboundPaused = false
    snapshotRefreshRequired = false
    canvasSnapshot = undefined
    const persisted =
      versionId === 'latest' ? readSession<IPersistedPending>('pending') : undefined
    markClean(false)
    if (persisted?.commands.length) {
      try {
        pendingSnapshot = {
          ...applyWireCommands(apiSnapshot, persisted.commands),
          ...privateValue,
        }
        pendingBatch = persisted.batch
        cleanHistory = null
        contentDirty.value = diffStoredSites(apiSnapshot, pendingSnapshot).length > 0
        if (contentDirty.value) {
          startSaveTimer(3000)
        } else {
          markClean()
        }
      } catch (error) {
        console.log('Discarding conflicting unsaved edits after reload:', error)
        preserveRecovery(
          error instanceof Error ? error.message : String(error),
          persisted.commands,
        )
        pendingSnapshot = { ...apiSnapshot, ...privateValue, history: null }
        savePrivateState(pendingSnapshot)
      }
    }
    updateLocalCache(data.content_updated_at)
    if (loadedVersionId === 'latest') {
      connectCollaboration()
    }
    return restoreSiteHelper(pendingSnapshot)
  }

  const restore = async (checkUpdateKey?: number): Promise<ISiteRestore | undefined> => {
    try {
      if (
        !apiSnapshot ||
        checkUpdateKey === undefined ||
        snapshotRefreshRequired ||
        activeVersionId() !== loadedVersionId
      ) {
        return await restoreFull()
      }
      // Older versions are read-only; operations are logged against the latest version
      if (loadedVersionId !== 'latest') {
        return undefined
      }
      if (canvasSnapshot && pendingSnapshot) {
        canvasSnapshot = undefined
        return restoreSiteHelper(pendingSnapshot)
      }
      try {
        await syncOperations()
      } catch (error) {
        if (toApiError(error)?.status === 401) {
          throw error
        }
        // A local rebase conflict is surfaced through saveError, not by replacing the site
        console.log('Collaboration sync failed:', error)
        return undefined
      }
      if (snapshotRefreshRequired) {
        return await restoreFull()
      }
      if (canvasSnapshot && pendingSnapshot) {
        canvasSnapshot = undefined
        return restoreSiteHelper(pendingSnapshot)
      }
      return undefined
    } catch (error) {
      console.log('Restore failed:', error)
      const apiError = toApiError(error)
      if (apiError?.status === 401) {
        throw error
      }
      return restoreSiteError(parseApiErrorKey(apiError))
    }
  }

  const setUpdateKey = (_key: string | undefined) => {
    // Collaborative writes use monotonic revisions instead of timestamp update keys.
  }

  return {
    saveState,
    siteId,
    saveError,
    lastSavedAt,
    initialize,
    save,
    saveEditor,
    restore,
    subscribeCollaboration,
    setUpdateKey,
  }
}
