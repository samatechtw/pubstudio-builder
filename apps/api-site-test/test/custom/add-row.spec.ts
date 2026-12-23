import {
  CustomDataAction,
  IAddRowApiRequest,
  IAddRowApiResponse,
  ICustomDataApiRequest,
} from '@pubstudio/shared/type-api-site-custom-data'
import supertest from 'supertest'
import TestAgent from 'supertest/lib/agent'
import { adminAuthHeader, ownerAuthHeader } from '../helpers/auth-helpers'
import {
  mockAddInvalidRow1,
  mockAddInvalidRow2,
  mockAddInvalidRow3,
  mockAddInvalidRow4,
  mockAddRowPayload1,
} from '../mocks/mock-add-row-payload'
import { mockCreateTablePayload } from '../mocks/mock-create-custom-table-payload'
import { resetSites } from '../helpers/reset-sites'
import { testConfig } from '../test.config'

describe('Add Row', () => {
  const testEndpoint = (siteId: string) => `/api/sites/${siteId}/custom_data`
  let api: TestAgent
  let adminAuth: string
  let siteId: string
  let payload: ICustomDataApiRequest
  let rowData: IAddRowApiRequest

  beforeAll(() => {
    api = supertest(testConfig.get('apiUrl'))
    adminAuth = adminAuthHeader()
  })

  beforeEach(async () => {
    siteId = '6d2c8359-6094-402c-bcbb-37202fd7c336'
    await resetSites(adminAuth)

    rowData = mockAddRowPayload1()
    payload = {
      action: CustomDataAction.AddRow,
      data: rowData,
    }
  })

  it('add row when requester is admin', async () => {
    const res = await api
      .post(testEndpoint(siteId))
      .set('Authorization', adminAuth)
      .send(payload)
      .expect(200)

    const body: IAddRowApiResponse = res.body
    expect(body.id).toEqual('1')
    expect(body.events).toEqual(1)
  })

  it('add row when requester is owner', async () => {
    const ownerAuth = ownerAuthHeader('903b3c28-deaa-45dc-a43f-511fe965d34e')

    const res = await api
      .post(testEndpoint(siteId))
      .set('Authorization', ownerAuth)
      .send(payload)
      .expect(200)

    const body: IAddRowApiResponse = res.body
    expect(body.id).toEqual('1')
    expect(body.events).toEqual(1)
  })

  // Test for issue: https://github.com/samatechtw/pubstudio-builder/issues/431
  // All user data should be escaped before hitting the database
  it('add row with arbitrary string data', async () => {
    const ownerAuth = ownerAuthHeader('903b3c28-deaa-45dc-a43f-511fe965d34e')
    const data = mockAddRowPayload1()
    data.row.name = "123abc+1'ABC'\"()`<>!@#$%^&*[]{}?/"
    data.row.email = 'testemail+2@gmail.com'
    payload.data = data

    const res = await api
      .post(testEndpoint(siteId))
      .set('Authorization', ownerAuth)
      .send(payload)
      .expect(200)

    const body: IAddRowApiResponse = res.body
    expect(body.events).toEqual(1)
  })

  it('add row when user is other owner', async () => {
    const ownerAuth = ownerAuthHeader('0c069253-e45d-487c-b7c0-cbe467c33a10')

    const res = await api
      .post(testEndpoint(siteId))
      .set('Authorization', ownerAuth)
      .send(payload)
      .expect(200)

    const body: IAddRowApiResponse = res.body
    expect(body.events).toEqual(1)
  })

  it('add row when requester is anonymous', async () => {
    const res = await api.post(testEndpoint(siteId)).send(payload).expect(200)

    const body: IAddRowApiResponse = res.body
    expect(body.events).toEqual(1)
  })

  it('keeps new tables private and limits submissions to the allowed fields', async () => {
    const url = testEndpoint(siteId)
    const table = mockCreateTablePayload('inbox')
    await api
      .post(url)
      .set('Authorization', adminAuth)
      .send({ action: 'CreateTable', data: table })
      .expect(201)
    const submit = (row: Record<string, string>) =>
      api.post(url).send({ action: 'AddRow', data: { table_name: 'inbox', row } })
    await submit({ name: 'One' }).expect(403)
    await api
      .post(url)
      .set('Authorization', adminAuth)
      .send({
        action: 'UpdateTable',
        data: { old_name: 'inbox', public_access: { add: ['name'] } },
      })
      .expect(200)
    await submit({ name: 'One', phone: '123' }).expect(403)
    await submit({ name: 'One' }).expect(200)
  })

  it('limits submissions per site and ignores client supplied IP headers', async () => {
    const url = testEndpoint(siteId)
    for (let i = 0; i < 10; i++) {
      rowData.row.name = `Visitor${i}`
      await api.post(url).send(payload).expect(200)
    }
    rowData.row.name = 'Blocked'
    await api
      .post(url)
      .set('X-Forwarded-For', '192.0.2.1')
      .set('X-Real-IP', '192.0.2.1')
      .send(payload)
      .expect(429)
    await api
      .post(testEndpoint('870aafc9-36e9-476a-b38c-c1aaaad9d9fe'))
      .send(payload)
      .expect(200)
    await api
      .post(url)
      .set('Authorization', adminAuth)
      .send({
        action: 'GetRow',
        data: {
          table_name: 'contact_form',
          filters: { field_eq: { field: 'name', value: 'Blocked' } },
        },
      })
      .expect(200, 'null')
  })

  describe('when request is not valid', () => {
    it('when adding a row with a duplicate unique constraint', async () => {
      await api
        .post(testEndpoint(siteId))
        .set('Authorization', adminAuth)
        .send(payload)
        .expect(200)

      payload.data = mockAddInvalidRow1()

      return api
        .post(testEndpoint(siteId))
        .set('Authorization', adminAuth)
        .send(payload)
        .expect({
          code: 'CustomDataUniqueFail',
          message: 'Unique constraint violation',
          status: 400,
        })
    })

    it('when adding a row with an invalid message length', async () => {
      payload.data = mockAddInvalidRow2()

      await api
        .post(testEndpoint(siteId))
        .set('Authorization', adminAuth)
        .send(payload)
        .expect({
          code: 'CustomDataMinLengthFail',
          message: 'message must be at least 3 characters',
          status: 400,
        })

      payload.data = mockAddInvalidRow3()

      await api
        .post(testEndpoint(siteId))
        .set('Authorization', adminAuth)
        .send(payload)
        .expect({
          code: 'CustomDataMaxLengthFail',
          message: 'message must be less than 100 characters',
          status: 400,
        })
    })

    it('when adding a row with invalid email format', () => {
      const invalidEmail = '123465hjkehk'
      payload.data = mockAddInvalidRow4(invalidEmail)

      return api
        .post(testEndpoint(siteId))
        .set('Authorization', adminAuth)
        .send(payload)
        .expect({
          code: 'CustomDataInvalidEmail',
          message: 'Invalid email',
          status: 400,
        })
    })

    it('when table_name is invalid', async () => {
      rowData.table_name = 'a'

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

    it('when table does not exist', async () => {
      rowData.table_name = 'fake_table'

      await api
        .post(testEndpoint(siteId))
        .set('Authorization', adminAuth)
        .send(payload)
        .expect(400, {
          code: 'CustomTableNotFound',
          message: 'Failed to validate request',
          status: 400,
        })
    })

    it('when column name is invalid', async () => {
      rowData.row['a'] = 'TEST'

      await api
        .post(testEndpoint(siteId))
        .set('Authorization', adminAuth)
        .send(payload)
        .expect(400, {
          code: 'CustomColumnNameInvalid',
          message: 'Invalid column name: a',
          status: 400,
        })
    })
  })
})
