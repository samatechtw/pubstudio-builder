import { IListSitesApiResponse } from '@pubstudio/shared/type-api-site-sites'
import supertest from 'supertest'
import TestAgent from 'supertest/lib/agent'
import { adminAuthHeader, ownerAuthHeader } from '../helpers/auth-helpers'
import { mockCreateSitePayload } from '../mocks/mock-create-site-payload'
import { resetSites } from '../helpers/reset-sites'
import { testConfig } from '../test.config'

describe('List Sites', () => {
  const testEndpoint = '/api/sites'
  let api: TestAgent
  let adminAuth: string

  beforeAll(() => {
    api = supertest(testConfig.get('apiUrl'))
    adminAuth = adminAuthHeader()
  })

  beforeEach(async () => {
    await resetSites(adminAuth)
  })

  describe('when request is valid and requestor is Admin', () => {
    it('returns 200 status code and sites metadata', async () => {
      const response = await api
        .get(testEndpoint)
        .set('Authorization', adminAuth)
        .expect(200)
      const body: IListSitesApiResponse = response.body

      for (const site of body) {
        expect(site.id).toBeDefined()
        expect(site.location).toBeDefined()
      }
    })

    it('adds a created site to the list', async () => {
      const response = await api
        .get(testEndpoint)
        .set('Authorization', adminAuth)
        .expect(200)
      const body: IListSitesApiResponse = response.body
      const beforeCount = body.length

      const createPayload = mockCreateSitePayload()
      await api
        .post(testEndpoint)
        .send(createPayload)
        .set('Authorization', adminAuth)
        .expect(201)

      const response2 = await api
        .get(testEndpoint)
        .set('Authorization', adminAuth)
        .expect(200)
      const body2: IListSitesApiResponse = response2.body
      expect(beforeCount + 1).toEqual(body2.length)
    })
  })

  describe('when request is not valid', () => {
    it('when bearer token is malformed', () => {
      return api.get(testEndpoint).set('Authorization', 'Bearer bad-auth').expect({
        code: 'InvalidAuth',
        message: 'Unauthorized',
        status: 401,
      })
    })

    it('when user is not authorized', () => {
      const ownerAuth = ownerAuthHeader('3ba201ff-a8d8-42bb-84ef-8470e6d97f78')

      return api.get(testEndpoint).set('Authorization', ownerAuth).expect({
        code: 'None',
        message: 'Forbidden',
        status: 403,
      })
    })
  })
})
