import { apiRequest } from '@pubstudio/shared/util-fetch-api'
import { SITE_SEEDS } from '../mocks/site-seeds'
import { testConfig } from '../test.config'

export const resetSites = async (adminAuth: string): Promise<void> => {
  await apiRequest({
    method: 'POST',
    baseUrl: testConfig.get('apiUrl'),
    url: '/api/admin/actions/reset',
    timeout: 10000,
    data: { seeds: SITE_SEEDS },
    headers: { Authorization: adminAuth },
  })
}
