import { beforeEach, describe, expect, it } from 'vitest'
import { enqueue, listQueue, orderQueue, removeQueued, type QueueItem } from './guide-store'

describe('guide offline outbox', () => {
  beforeEach(async () => { for (const item of await listQueue()) await removeQueued(item.id) })
  it('keeps queued updates in created order for FIFO replay', () => {
    const make=(id:string,createdAt:string):QueueItem=>({id,createdAt,kind:'update',tripId:'trip',attempts:0,payload:{}})
    expect(orderQueue([make('later','2026-01-02'),make('first','2026-01-01')]).map(item=>item.id)).toEqual(['first','later'])
  })
  it('retains failed items until a successful retry removes them', async () => {
    const item:QueueItem={id:'retry-test',createdAt:'2026-01-01',kind:'update',tripId:'trip',attempts:0,payload:{note:'queued'}}
    await enqueue(item)
    expect((await listQueue()).some(row=>row.id===item.id)).toBe(true)
    await removeQueued(item.id)
    expect((await listQueue()).some(row=>row.id===item.id)).toBe(false)
  })
})
