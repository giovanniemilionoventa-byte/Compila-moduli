import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { EncryptedBlob, LayoutPatch } from '../../types/domain'

export interface VaultRecord {
  id: string
  encryptedBlob: EncryptedBlob
  updatedAt: number
}

export interface MetaRecord {
  key: string
  value: string
  updatedAt: number
}

export interface ModuliZeroDB extends DBSchema {
  meta: {
    key: string
    value: MetaRecord
  }
  vault: {
    key: string
    value: VaultRecord
  }
  layoutPatches: {
    key: string
    value: LayoutPatch
    indexes: { byField: string }
  }
}

const DB_NAME = 'modulizero'
const DB_VERSION = 1

let dbPromise: Promise<IDBPDatabase<ModuliZeroDB>> | null = null

export function getDB(): Promise<IDBPDatabase<ModuliZeroDB>> {
  if (!dbPromise) {
    dbPromise = openDB<ModuliZeroDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' })
        }
        if (!db.objectStoreNames.contains('vault')) {
          db.createObjectStore('vault', { keyPath: 'id' })
        }
        if (!db.objectStoreNames.contains('layoutPatches')) {
          const store = db.createObjectStore('layoutPatches', { keyPath: 'id' })
          store.createIndex('byField', 'fieldId')
        }
      },
    })
  }
  return dbPromise
}

export async function closeDB(): Promise<void> {
  if (dbPromise) {
    const db = await dbPromise
    db.close()
    dbPromise = null
  }
}

export const metaStore = {
  async get(key: string): Promise<MetaRecord | undefined> {
    const db = await getDB()
    return db.get('meta', key)
  },
  async set(key: string, value: string): Promise<void> {
    const db = await getDB()
    await db.put('meta', { key, value, updatedAt: Date.now() })
  },
  async delete(key: string): Promise<void> {
    const db = await getDB()
    await db.delete('meta', key)
  },
  async clear(): Promise<void> {
    const db = await getDB()
    await db.clear('meta')
  },
}

export const vaultStore = {
  async get(id: string): Promise<VaultRecord | undefined> {
    const db = await getDB()
    return db.get('vault', id)
  },
  async set(record: VaultRecord): Promise<void> {
    const db = await getDB()
    await db.put('vault', { ...record, updatedAt: Date.now() })
  },
  async delete(id: string): Promise<void> {
    const db = await getDB()
    await db.delete('vault', id)
  },
  async clear(): Promise<void> {
    const db = await getDB()
    await db.clear('vault')
  },
  async getAll(): Promise<VaultRecord[]> {
    const db = await getDB()
    return db.getAll('vault')
  },
}

export const layoutPatchesStore = {
  async get(id: string): Promise<LayoutPatch | undefined> {
    const db = await getDB()
    return db.get('layoutPatches', id)
  },
  async set(patch: LayoutPatch): Promise<void> {
    const db = await getDB()
    await db.put('layoutPatches', patch)
  },
  async delete(id: string): Promise<void> {
    const db = await getDB()
    await db.delete('layoutPatches', id)
  },
  async getByField(fieldId: string): Promise<LayoutPatch[]> {
    const db = await getDB()
    return db.getAllFromIndex('layoutPatches', 'byField', fieldId)
  },
  async clear(): Promise<void> {
    const db = await getDB()
    await db.clear('layoutPatches')
  },
}

export async function wipeAllData(): Promise<void> {
  await metaStore.clear()
  await vaultStore.clear()
  await layoutPatchesStore.clear()
  await closeDB()
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (!navigator.storage?.persist) return false
  try {
    const already = await navigator.storage.persisted()
    if (already) return true
    return await navigator.storage.persist()
  } catch {
    return false
  }
}
