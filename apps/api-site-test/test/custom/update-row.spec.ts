import {
  CustomDataAction,
  ICustomDataApiRequest,
  ICustomTableColumnRule,
  IModifyColumnApiRequest,
  IUpdateRowApiRequest,
  IUpdateRowResponse,
  IUpdateTableApiRequest,
} from '@pubstudio/shared/type-api-site-custom-data'
import supertest from 'supertest'
import TestAgent from 'supertest/lib/agent'
import { adminAuthHeader, ownerAuthHeader } from '../helpers/auth-helpers'
import { mockAddRowPayload1, mockAddRowPayload2 } from '../mocks/mock-add-row-payload'
import {
  mockUpdateInvalidRow1,
  mockUpdateInvalidRow2,
  mockUpdateInvalidRow3,
  mockUpdateInvalidRow4,
  mockUpdateRowPayload1,
  mockUpdateRowPayload2,
} from '../mocks/mock-update-row-payload'
import { resetSites } from '../helpers/reset-sites'
import { testConfig } from '../test.config'

describe('Update Row', () => {
  const testEndpoint = (siteId: string) => `/api/sites/${siteId}/custom_data`
  let api: TestAgent
  let adminAuth: string
  let siteId: string
  let payload: ICustomDataApiRequest
  let updateData: IUpdateRowApiRequest

  beforeAll(() => {
    api = supertest(testConfig.get('apiUrl'))
    adminAuth = adminAuthHeader()
  })

  beforeEach(async () => {
    siteId = '6d2c8359-6094-402c-bcbb-37202fd7c336'
    await resetSites(adminAuth)

    updateData = mockUpdateRowPayload1()
    payload = {
      action: CustomDataAction.UpdateRow,
      data: updateData,
    }

    // Add Row
    await api
      .post(testEndpoint(siteId))
      .set('Authorization', adminAuth)
      .send({
        action: CustomDataAction.AddRow,
        data: mockAddRowPayload1(),
      })
      .expect(200)
  })

  const makePayload = (row: Record<string, string>) => {
    updateData = {
      table_name: 'contact_form',
      row_id: 1,
      new_row: row,
    }
    payload = {
      action: CustomDataAction.UpdateRow,
      data: updateData,
    }
    return payload
  }

  const addValidators = async (noEmail?: boolean) => {
    const rules: ICustomTableColumnRule[] = [
      { rule_type: 'MinLength', parameter: 4 },
      { rule_type: 'MaxLength', parameter: 30 },
      { rule_type: 'Unique' },
      { rule_type: 'Required' },
    ]
    if (!noEmail) {
      rules.push({ rule_type: 'Email' })
    }
    const modifyRequest: IModifyColumnApiRequest = {
      table_name: 'contact_form',
      old_column_name: 'name',
      new_column_info: {
        data_type: 'TEXT',
        validation_rules: rules,
      },
    }
    const payload = {
      action: CustomDataAction.ModifyColumn,
      data: modifyRequest,
    }
    await api
      .post(testEndpoint(siteId))
      .set('Authorization', adminAuth)
      .send(payload)
      .expect(200)
  }

  it('update row when requester is admin', async () => {
    const res = await api
      .post(testEndpoint(siteId))
      .set('Authorization', adminAuth)
      .send(payload)
      .expect(200)

    const body: IUpdateRowResponse = res.body

    expect(body.events).toEqual(0)
    expect(body.updated_row['name']).toEqual('Jessie')
    expect(body.updated_row['message']).toEqual('Hello there!')
    expect(body.updated_row['email']).toEqual('jjj@abc.com')
  })

  it('update one field in row', async () => {
    const name = "O'Connor"
    const payload = makePayload({ name })
    const res = await api
      .post(testEndpoint(siteId))
      .set('Authorization', adminAuth)
      .send(payload)
      .expect(200)

    const body: IUpdateRowResponse = res.body

    expect(body.updated_row['name']).toEqual(name)
    expect(body.updated_row['message']).toEqual('Hello there!')
    expect(body.updated_row['email']).toEqual('john_test@abc.com')
  })

  it('update a field to the same value when it is Unique', async () => {
    await addValidators(true)
    const name = 'John'
    const message = 'Testing123'
    const payload = makePayload({ name, message })

    const res = await api
      .post(testEndpoint(siteId))
      .set('Authorization', adminAuth)
      .send(payload)
      .expect(200)

    const body: IUpdateRowResponse = res.body

    expect(body.updated_row['name']).toEqual(name)
    expect(body.updated_row['message']).toEqual(message)
    expect(body.updated_row['email']).toEqual('john_test@abc.com')
  })

  it('update a field, when another field has validators', async () => {
    await addValidators()
    const message = 'Update message'
    const payload = makePayload({ message })

    const res = await api
      .post(testEndpoint(siteId))
      .set('Authorization', adminAuth)
      .send(payload)
      .expect(200)

    const body: IUpdateRowResponse = res.body

    expect(body.updated_row['name']).toEqual('John')
    expect(body.updated_row['message']).toEqual(message)
    expect(body.updated_row['email']).toEqual('john_test@abc.com')
  })

  it('update a field with validators', async () => {
    await addValidators()
    const name = 'sama@samatech.tw'
    const payload = makePayload({ name })

    const res = await api
      .post(testEndpoint(siteId))
      .set('Authorization', adminAuth)
      .send(payload)
      .expect(200)

    const body: IUpdateRowResponse = res.body

    expect(body.updated_row['name']).toEqual(name)
    expect(body.updated_row['message']).toEqual('Hello there!')
    expect(body.updated_row['email']).toEqual('john_test@abc.com')
  })

  it('update row when requester is owner', async () => {
    const ownerId = '903b3c28-deaa-45dc-a43f-511fe965d34e'
    const ownerAuth = ownerAuthHeader(ownerId)

    payload.data = mockUpdateRowPayload2()

    const res = await api
      .post(testEndpoint(siteId))
      .set('Authorization', ownerAuth)
      .send(payload)
      .expect(200)

    const body: IUpdateRowResponse = res.body

    expect(body.events).toEqual(0)
    expect(body.updated_row['name']).toEqual('Albert')
    expect(body.updated_row['message']).toEqual('Hello there!')
    expect(body.updated_row['email']).toEqual('john_test@abc.com')
  })

  it('returns events count when table has UpdateRow event', async () => {
    // Add UpdateRow event to table
    const updateTable: IUpdateTableApiRequest = {
      old_name: updateData.table_name,
      events: [
        {
          event_type: 'EmailRow',
          trigger: 'UpdateRow',
          options: { recipients: ['test@samatech.tw'] },
        },
      ],
    }
    await api
      .post(testEndpoint(siteId))
      .set('Authorization', adminAuth)
      .send({
        action: CustomDataAction.UpdateTable,
        data: updateTable,
      })
      .expect(200)

    // Update row and check events
    payload.data = mockUpdateRowPayload2()
    const res = await api
      .post(testEndpoint(siteId))
      .set('Authorization', adminAuth)
      .send(payload)
      .expect(200)

    const body: IUpdateRowResponse = res.body
    expect(body.events).toEqual(1)
  })

  it('denies anonymous and unrelated owners access by id', async () => {
    await api.post(testEndpoint(siteId)).send(payload).expect(403)
    await api
      .post(testEndpoint(siteId))
      .set('Authorization', ownerAuthHeader('0c069253-e45d-487c-b7c0-cbe467c33a10'))
      .send(payload)
      .expect(403)
  })

  it('requires the row code and only permits configured edits without returning private fields', async () => {
    const url = testEndpoint(siteId)
    const code = '838f5aa0-48af-47cc-ae6e-245ea778bcb0'
    const update = { code_column: 'name', fields: ['message'] }
    const configure = (public_access: object) =>
      api
        .post(url)
        .set('Authorization', adminAuth)
        .send({
          action: 'UpdateTable',
          data: { old_name: 'contact_form', public_access },
        })
    await configure({ update, add: ['name'] }).expect(400)
    await configure({ update, get: { by: 'email', fields: ['name'] } }).expect(400)
    await configure({ update }).expect(200)
    await api
      .post(url)
      .set('Authorization', adminAuth)
      .send(makePayload({ name: code }))
      .expect(200)
    const edit = (
      edit_code: string | undefined,
      new_row = { message: 'Changed' } as Record<string, string>,
    ) =>
      api.post(url).send({
        action: 'UpdateRow',
        data: { table_name: 'contact_form', row_id: 1, edit_code, new_row },
      })
    await edit(undefined).expect(403)
    await edit('738f5aa0-48af-47cc-ae6e-245ea778bcb0').expect(403)
    await edit(code, { email: 'new@example.com' }).expect(403)
    await edit(code).expect(200, { updated_row: {}, events: 0 })
    const res = await api
      .post(url)
      .set('Authorization', adminAuth)
      .send({ action: 'GetRow', data: { table_name: 'contact_form' } })
      .expect(200)
    expect(res.body).toMatchObject({
      message: 'Changed',
      name: code,
      email: 'john_test@abc.com',
    })
  })

  describe('when request is not valid', () => {
    it('when MinLength validator is not met', async () => {
      await addValidators()
      const name = 's@s'
      const payload = makePayload({ name })

      await api
        .post(testEndpoint(siteId))
        .set('Authorization', adminAuth)
        .send(payload)
        .expect(400, {
          code: 'CustomDataMinLengthFail',
          message: 'name must be at least 4 characters',
          status: 400,
        })
    })

    it('when MaxLength validator is not met', async () => {
      await addValidators()
      const name = 'thisemailistoolongforthecolumn@alongwebsitenamedotcom.com'
      const payload = makePayload({ name })

      await api
        .post(testEndpoint(siteId))
        .set('Authorization', adminAuth)
        .send(payload)
        .expect(400, {
          code: 'CustomDataMaxLengthFail',
          message: 'name must be less than 30 characters',
          status: 400,
        })
    })

    it('when Required validator is not met', async () => {
      await addValidators()
      const name = ''
      const payload = makePayload({ name })

      await api
        .post(testEndpoint(siteId))
        .set('Authorization', adminAuth)
        .send(payload)
        .expect(400, {
          code: 'CustomDataMinLengthFail',
          message: 'name must be at least 4 characters',
          status: 400,
        })
    })

    it('when Email validator is not met', async () => {
      await addValidators()
      const name = 'test'
      const payload = makePayload({ name })

      await api
        .post(testEndpoint(siteId))
        .set('Authorization', adminAuth)
        .send(payload)
        .expect(400, {
          code: 'CustomDataInvalidEmail',
          message: 'Invalid email',
          status: 400,
        })
    })

    it('when no changes are made to the row', async () => {
      const name = 'John'
      const payload = makePayload({ name })
      await api
        .post(testEndpoint(siteId))
        .set('Authorization', adminAuth)
        .send(payload)
        .expect(400, {
          code: 'NoUpdates',
          message: 'Failed to validate request',
          status: 400,
        })
    })

    it('when table_name is invalid', async () => {
      updateData.table_name = 'a'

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

    it('when column name is invalid', async () => {
      updateData.new_row = {
        a: 'Jessie',
        message: 'Test Jessie!',
        email: 'jjj@abc.com',
      }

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

    it('when updating a row with a duplicate unique constraint', async () => {
      // Add another row
      await api
        .post(testEndpoint(siteId))
        .set('Authorization', adminAuth)
        .send({
          action: CustomDataAction.AddRow,
          data: mockAddRowPayload2(),
        })
        .expect(200)

      payload.data = mockUpdateInvalidRow1()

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

    it('when updating a row with an invalid message length', async () => {
      payload.data = mockUpdateInvalidRow2()

      await api
        .post(testEndpoint(siteId))
        .set('Authorization', adminAuth)
        .send(payload)
        .expect({
          code: 'CustomDataMinLengthFail',
          message: 'message must be at least 3 characters',
          status: 400,
        })

      payload.data = mockUpdateInvalidRow3()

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

    it('when updating a row with invalid email format', () => {
      const invalidEmail = '123465hjkehk'
      payload.data = mockUpdateInvalidRow4(invalidEmail)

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
  })
})
