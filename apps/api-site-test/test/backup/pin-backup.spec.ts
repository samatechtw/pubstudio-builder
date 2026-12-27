import { IListSiteBackupsApiResponse } from '@pubstudio/shared/type-api-site-backup'
import supertest from 'supertest'
import { adminAuthHeader, ownerAuthHeader } from '../helpers/auth-helpers'
import { resetSites } from '../helpers/reset-sites'
import { testConfig } from '../test.config'

describe('Backup pins', () => {
  const api = supertest(testConfig.get('apiUrl'))
  const admin = adminAuthHeader()
  const owner = ownerAuthHeader('903b3c28-deaa-45dc-a43f-511fe965d34e')
  const path = '/api/sites/870aafc9-36e9-476a-b38c-c1aaaad9d9fe/backups'
  const other = '/api/sites/2af5f0a4-c273-42ff-b5bc-847332cbb29f/backups'
  const create = (url = path) => api.post(url).set('Authorization', admin).expect(200)
  const list = async (url = path): Promise<IListSiteBackupsApiResponse> =>
    (await api.get(url).set('Authorization', admin).expect(200)).body
  const pin = (id: number, pinned = true, url = path, auth = owner) =>
    api.patch(`${url}/${id}`).set('Authorization', auth).send({ pinned })

  beforeEach(async () => {
    await resetSites(admin)
    await create()
  })

  it('rotates only unpinned backups, including after a restore', async () => {
    const [first] = await list()
    expect(first.pinned).toBe(false)
    await pin(first.id).expect(200)
    for (let count = 1; count <= 3; count++) {
      expect((await create()).body.count).toBe(count)
    }
    const before = await list()
    expect(before).toHaveLength(4)
    expect(new Set(before.map((b) => b.url)).size).toBe(4)
    await api
      .post(`${path}/${before[1].id}/actions/restore`)
      .set('Authorization', owner)
      .expect(200)
    const after = await list()
    expect(after).toHaveLength(4)
    expect(after[0]).toMatchObject({ id: first.id, pinned: true })
    expect(after.map((b) => b.id)).not.toContain(before[1].id)
    await pin(first.id, false).expect(200)
    await create()
    expect((await list()).map((b) => b.id)).not.toContain(first.id)
  })

  it('caps concurrent pins per site and allows unpinning at the limit', async () => {
    for (let i = 0; i < 3; i++) {
      const backups = await list()
      await pin(backups[i].id).expect(200)
      await create()
    }
    const backups = await list()
    await pin(backups[0].id).expect(200)
    await pin(backups[3].id).expect(400)
    await create(other)
    await pin((await list(other))[0].id, true, other, admin).expect(200)
    await pin(backups[0].id, false).expect(200)
    const results = await Promise.all([pin(backups[0].id), pin(backups[3].id)])
    expect(results.map((r) => r.status).sort()).toEqual([200, 400])
    expect((await list()).filter((b) => b.pinned)).toHaveLength(3)
  })

  it('checks ownership and site membership', async () => {
    const [backup] = await list()
    await pin(backup.id, true, other).expect(403)
    await pin(backup.id, true, other, admin).expect(404)
    await api.patch(`${path}/${backup.id}`).send({ pinned: true }).expect(401)
    expect((await list())[0].pinned).toBe(false)
  })
})
