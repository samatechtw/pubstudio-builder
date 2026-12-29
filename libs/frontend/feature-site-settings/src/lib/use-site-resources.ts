import { useSiteApi } from '@pubstudio/frontend/data-access-site-api'
import { store } from '@pubstudio/frontend/data-access-web-store'
import { parseApiErrorKey, PSApi, toApiError } from '@pubstudio/frontend/util-api'
import { resolveSiteServerAddress } from '@pubstudio/frontend/util-config'
import { ISiteViewModel } from '@pubstudio/shared/type-api-platform-site'
import { IListSiteBackupsApiResponse } from '@pubstudio/shared/type-api-site-backup'
import { IGetSiteUsageApiResponse } from '@pubstudio/shared/type-api-site-sites'
import { plainResponseInterceptors } from '@pubstudio/shared/util-web-site-api'
import { Ref, ref } from 'vue'

export type IGetSiteUsageParams = Pick<ISiteViewModel, 'id' | 'site_server'>

export interface ISiteResourcesFeature {
  usageLoading: Ref<boolean>
  errorKey: Ref<string | undefined>
  usage: Ref<IGetSiteUsageApiResponse | undefined>
  getSiteUsage: (data: IGetSiteUsageParams) => Promise<void>
}

const siteResourceApi = (address: string) =>
  new PSApi({
    baseUrl: `${resolveSiteServerAddress(address)}/api/`,
    userToken: store.auth.token,
    responseInterceptors: [...plainResponseInterceptors],
  })

export const useSiteBackups = (address: string, siteId: string) => {
  const api = siteResourceApi(address)
  const path = `sites/${siteId}/backups`

  const request = async <T>(url: string, method: string, data?: { pinned: boolean }) => {
    const response = await api.authRequest<T>({ url, method, data })
    if (!response.ok) {
      throw response.data
    }
    return response.data
  }

  return {
    list: () => request<IListSiteBackupsApiResponse>(path, 'GET'),
    pin: (id: number, pinned: boolean) => request(`${path}/${id}`, 'PATCH', { pinned }),
    restore: (id: number) => request(`${path}/${id}/actions/restore`, 'POST'),
    delete: (id: number) => request(`${path}/${id}`, 'DELETE'),
  }
}

export const useSiteResources = (): ISiteResourcesFeature => {
  const usageLoading = ref(false)
  const errorKey = ref()
  const usage = ref<IGetSiteUsageApiResponse>()

  const getSiteUsage = async (site: IGetSiteUsageParams): Promise<void> => {
    const apiSite = siteResourceApi(site.site_server.address)
    try {
      usageLoading.value = true
      const siteApi = useSiteApi(apiSite)
      usage.value = await siteApi.getSiteUsage(site.id)
    } catch (e) {
      errorKey.value = parseApiErrorKey(toApiError(e))
    } finally {
      usageLoading.value = false
    }
  }

  return {
    usageLoading,
    errorKey,
    usage,
    getSiteUsage,
  }
}
