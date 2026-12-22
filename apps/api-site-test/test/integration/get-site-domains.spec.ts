import { IGetSiteDomainsApiResponse } from '@pubstudio/shared/type-api-site-sites'
import supertest from 'supertest'
import TestAgent from 'supertest/lib/agent'
import { adminAuthHeader, ownerAuthHeader } from '../helpers/auth-helpers'
import { resetSites } from '../helpers/reset-sites'
import { testConfig } from '../test.config'

describe('Get Site Domains', () => {
  const testEndpoint = (siteId: string) => `/api/sites/${siteId}/domains`
  let api: TestAgent
  let adminAuth: string
  let siteId: string

  beforeAll(() => {
    api = supertest(testConfig.get('apiUrl'))
    adminAuth = adminAuthHeader()
  })

  beforeEach(async () => {
    await resetSites(adminAuth)
    siteId = '6d2c8359-6094-402c-bcbb-37202fd7c336'
  })

  it('gets site domains when requester is admin', async () => {
    const execEnv = testConfig.get('execEnv')

    const response = await api
      .get(testEndpoint(siteId))
      .set('Authorization', adminAuth)
      .expect(200)
    const body: IGetSiteDomainsApiResponse = response.body

    expect(body.domains).toEqual([
      { domain: 'www.myblog.org', verified: false },
      { domain: 'user1-site2.localhost', verified: false },
      { domain: `user1-site2-subdomain.${execEnv}.pubstud.io`, verified: false },
    ])
  })

  describe('when request is not valid', () => {
    it('when user is other owner', () => {
      const ownerAuth = ownerAuthHeader('0c069253-e45d-487c-b7c0-cbe467c33a10')

      return api.get(testEndpoint(siteId)).set('Authorization', ownerAuth).expect(403, {
        code: 'None',
        message: 'Forbidden',
        status: 403,
      })
    })

    it('when requester is anonymous', () => {
      return api.get(testEndpoint(siteId)).expect(401, {
        code: 'Unauthorized',
        message: 'Unauthorized',
        status: 401,
      })
    })
  })
})
