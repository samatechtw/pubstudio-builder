import supertest from 'supertest'
import { adminAuthHeader, ownerAuthHeader } from '../helpers/auth-helpers'
import { resetSites } from '../helpers/reset-sites'
import { testConfig } from '../test.config'

describe('Site API maintenance', () => {
  const api = supertest(testConfig.get('apiUrl'))
  const endpoint = '/api/admin/actions/maintenance'
  const site = '/api/sites/870aafc9-36e9-476a-b38c-c1aaaad9d9fe'
  const host = 'test3.localhost'
  const admin = adminAuthHeader()
  const owner = ownerAuthHeader('903b3c28-deaa-45dc-a43f-511fe965d34e')

  const setMode = (status: 'None' | 'Readonly' | 'Shutdown') =>
    api
      .post(endpoint)
      .set('Authorization', admin)
      .send({ status })
      .expect(200, { status })

  const usage = () => api.get(site + '/usage').set('Authorization', owner)

  beforeEach(async () => {
    await resetSites(admin)
  })

  afterEach(async () => {
    await setMode('None')
  })

  it('requires an admin and a valid status', async () => {
    await api.get(endpoint).expect(401)
    await api.get(endpoint).set('Authorization', owner).expect(403)
    await api.post(endpoint).send({ status: 'Shutdown' }).expect(401)
    await api
      .post(endpoint)
      .set('Authorization', owner)
      .send({ status: 'Shutdown' })
      .expect(403)
    await api
      .post(endpoint)
      .set('Authorization', admin)
      .send({ status: 'Invalid' })
      .expect(400)
    await usage().expect(200)
  })

  it('Readonly serves sites and owner reads without recording usage', async () => {
    await setMode('Readonly')
    await api.get('/api/healthz').expect(200)
    const before = await usage().expect(200)
    await api.get('/').set('Host', host).expect(200)
    await api.get('/api/sites/current').set('Host', host).expect(200)
    await usage().expect(200, before.body)
  })

  it('Readonly rejects edits, operations, custom data and usage writes', async () => {
    const status = 'Readonly'
    await setMode(status)
    await api.get(endpoint).set('Authorization', admin).expect(200, { status })
    for (const request of [
      api.patch(site),
      api.post(site + '/operations'),
      api.post(site + '/custom_data'),
      api.post(site + '/usage/actions/page_view'),
      api.get('/api/actions/persist-usage'),
      api.get('/api/actions/reset-cache'),
    ]) {
      await request.expect(503, { status })
    }
  })

  it('Shutdown blocks API and published requests while health and admin actions work', async () => {
    const status = 'Shutdown'
    await setMode(status)
    await api.get(endpoint).set('Authorization', admin).expect(200, { status })
    await api.get('/api/healthz').expect(200)
    await api.get('/').set('Host', host).expect(503, { status })
    await usage().expect(503, { status })
    await api.post(site + '/operations').expect(503, { status })
    await api
      .post(endpoint)
      .set('Authorization', owner)
      .send({ status: 'None' })
      .expect(403)
    await setMode('Readonly')
    await usage().expect(200)
  })

  it('None restores writes after maintenance', async () => {
    await setMode('Shutdown')
    await setMode('None')
    await api
      .patch(site)
      .set('Authorization', owner)
      .send({ name: 'Restored' })
      .expect(200)
  })
})
