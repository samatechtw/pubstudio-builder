import {
  CustomDataAction,
  ICustomDataApiRequest,
  IListTablesResponse,
  IUpdateTableApiRequest,
} from '@pubstudio/shared/type-api-site-custom-data'
import supertest from 'supertest'
import TestAgent from 'supertest/lib/agent'
import { adminAuthHeader, ownerAuthHeader } from '../helpers/auth-helpers'
import { mockListTablesPayload } from '../mocks/mock-list-tables-payload'
import { mockUpdateTablePayload } from '../mocks/mock-update-custom-table-payload'
import { resetSites } from '../helpers/reset-sites'
import { testConfig } from '../test.config'

describe('Update Custom Table', () => {
  const testEndpoint = (siteId: string) => `/api/sites/${siteId}/custom_data`
  let api: TestAgent
  let adminAuth: string
  let siteId: string
  let tableName: string
  let payload: ICustomDataApiRequest
  let data: IUpdateTableApiRequest

  beforeAll(() => {
    api = supertest(testConfig.get('apiUrl'))
    adminAuth = adminAuthHeader()
  })

  beforeEach(async () => {
    siteId = '6d2c8359-6094-402c-bcbb-37202fd7c336'
    tableName = 'contact_form'
    data = mockUpdateTablePayload(tableName)
    payload = {
      action: CustomDataAction.UpdateTable,
      data,
    }
    await resetSites(adminAuth)
  })

  const verifyTable = async () => {
    payload.action = CustomDataAction.ListTables
    payload.data = mockListTablesPayload()

    const res2 = await api
      .post(testEndpoint(siteId))
      .set('Authorization', adminAuth)
      .send(payload)
      .expect(200)

    const body: IListTablesResponse = res2.body
    expect(body.total).toEqual(1)
    const newName = data.new_name ?? data.old_name
    const table = body.results.find((t) => t.name === newName)

    expect(table).toBeDefined()
    if (data.events) {
      expect(table?.events).toEqual(data.events)
    }
  }

  it('updates table when requester is admin', async () => {
    data.new_name = 'new_table_name'
    await api
      .post(testEndpoint(siteId))
      .set('Authorization', adminAuth)
      .send(payload)
      .expect(200)

    // Verify
    await verifyTable()
  })

  describe('when requester is owner', () => {
    let ownerId: string
    let ownerAuth: string

    beforeEach(() => {
      ownerId = '903b3c28-deaa-45dc-a43f-511fe965d34e'
      ownerAuth = ownerAuthHeader(ownerId)
    })

    it('updates table name', async () => {
      data.new_name = 'new_table_name'
      await api
        .post(testEndpoint(siteId))
        .set('Authorization', ownerAuth)
        .send(payload)
        .expect(200)

      // Verify
      await verifyTable()
    })

    it('updates table events', async () => {
      data.events = [
        {
          event_type: 'EmailRow',
          trigger: 'AddRow',
          options: {
            recipients: ['test@samatech.tw'],
            subject: 'Message from ${name}',
            body: '${email}\n${message}',
          },
        },
        {
          event_type: 'EmailRow',
          trigger: 'UpdateRow',
          options: { recipients: ['test@samatech.tw'] },
        },
      ]
      await api
        .post(testEndpoint(siteId))
        .set('Authorization', ownerAuth)
        .send(payload)
        .expect(200)

      // Verify
      await verifyTable()
    })
  })

  describe('when request is not valid', () => {
    it('when user is not authorized', () => {
      const ownerAuth = ownerAuthHeader('3ba201ff-a8d8-42bb-84ef-8470e6d97f78')

      return api
        .post(testEndpoint(siteId))
        .set('Authorization', ownerAuth)
        .send(payload)
        .expect({
          code: 'None',
          message: 'Forbidden',
          status: 403,
        })
    })

    it('when requester is anonymous', () => {
      return api.post(testEndpoint(siteId)).send(payload).expect(403, {
        code: 'None',
        message: 'Forbidden',
        status: 403,
      })
    })

    it.each([
      '',
      'a',
      '123abc',
      'a'.repeat(101),
      'site_versions',
      'custom_data_info',
      'sqlite_table',
    ])('when table_name is invalid', async (tableName: string) => {
      data.new_name = tableName

      await api
        .post(testEndpoint(siteId))
        .set('Authorization', adminAuth)
        .send(payload)
        .expect(400, {
          code: 'CustomTableNameInvalid',
          message: 'Restricted table name',
          status: 400,
        })
    })

    it('when table already exists', async () => {
      data.new_name = 'contact_form'

      await api
        .post(testEndpoint(siteId))
        .set('Authorization', adminAuth)
        .send(payload)
        .expect(400, {
          code: 'CustomTableNameExists',
          message: 'Table already exists',
          status: 400,
        })
    })

    it.each([{ subject: 'x'.repeat(201) }, { body: 'x'.repeat(10001) }, { html: true }])(
      'rejects invalid email template options %#',
      async (options) => {
        data.events = [
          {
            event_type: 'EmailRow',
            trigger: 'AddRow',
            options: { recipients: ['test@samatech.tw'], ...options },
          },
        ]
        await api
          .post(testEndpoint(siteId))
          .set('Authorization', adminAuth)
          .send(payload)
          .expect(400)
      },
    )

    it('when table event includes EmailRow with too many recipients', async () => {
      data.events = [
        {
          event_type: 'EmailRow',
          trigger: 'AddRow',
          options: {
            recipients: [
              'test@samatech.tw',
              'test1@samatech.tw',
              'test2@samatech.tw',
              'test3@samatech.tw',
              'test4@samatech.tw',
              'test5@samatech.tw',
              'test6@samatech.tw',
              'test7@samatech.tw',
              'test8@samatech.tw',
              'test9@samatech.tw',
              'test10@samatech.tw',
            ],
          },
        },
      ]
      await api
        .post(testEndpoint(siteId))
        .set('Authorization', adminAuth)
        .send(payload)
        .expect(400, {
          code: 'InvalidFormData',
          message: 'Failed to validate request',
          status: 400,
        })
    })

    it('when table event includes EmailRow with invalid recipient', async () => {
      data.events = [
        {
          event_type: 'EmailRow',
          trigger: 'AddRow',
          options: {
            recipients: [
              'testtesttesttesttesttesttesttesttesttesttesttesttesttesttesttesttesttesttesttesttesttesttesttest12345@samatech.tw',
            ],
          },
        },
      ]
      await api
        .post(testEndpoint(siteId))
        .set('Authorization', adminAuth)
        .send(payload)
        .expect(400, {
          code: 'InvalidFormData',
          message: 'Failed to validate request',
          status: 400,
        })
    })
  })
})
