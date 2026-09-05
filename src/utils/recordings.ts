export interface SavedRecording { id: string; exercise: string; at: number; blob: Blob; transcript: string }
function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('letz-28-recordings', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('recordings', { keyPath: 'id' })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}
export async function loadRecordings(exercise: string): Promise<SavedRecording[]> {
  const db = await database()
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction('recordings').objectStore('recordings').getAll()
      request.onsuccess = () => resolve((request.result as SavedRecording[]).filter(item => item.exercise === exercise).sort((a, b) => a.at - b.at))
      request.onerror = () => reject(request.error)
    })
  } finally { db.close() }
}
export async function saveRecording(item: SavedRecording) {
  const db = await database()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('recordings', 'readwrite')
      const records = tx.objectStore('recordings')
      const request = records.getAll()
      request.onsuccess = () => {
        const all = [...request.result as SavedRecording[], item].sort((a, b) => b.at - a.at)
        const own = all.filter(entry => entry.exercise === item.exercise)
        const removed = new Set([...own.slice(2), ...all.slice(30)].map(entry => entry.id))
        for (const id of removed) records.delete(id)
        if (!removed.has(item.id)) records.put(item)
      }
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
  } finally { db.close() }
}
export async function deleteRecording(id: string) {
  const db = await database()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('recordings', 'readwrite')
      tx.objectStore('recordings').delete(id)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
  } finally { db.close() }
}
