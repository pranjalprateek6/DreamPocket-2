import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { worker } from '@electric-sql/pglite/worker'
import { migrate, packError } from './schema'

// One tab owns the database file; the others talk to it through this worker.
worker({
  async init(options) {
    const db = await PGlite.create({ dataDir: options.dataDir, extensions: { pgcrypto } })
    // Set up in memory, then save once. An interrupted first launch leaves nothing half-built, and starts are faster.
    const save = db.syncToFs.bind(db)
    db.syncToFs = async () => {}
    await migrate(db)
    db.syncToFs = save
    await save()
    for (const method of ['execProtocol', 'execProtocolStream'] as const) {
      const run = db[method].bind(db) as (message: Uint8Array, options: object) => Promise<never>
      // Left alone, the worker saves to disk after every protocol message. local.ts saves once per change instead.
      db[method] = async (message: Uint8Array) => { try { return await run(message, { syncToFs: false }) } catch (e) { throw packError(e) } }
    }
    return db
  },
})
