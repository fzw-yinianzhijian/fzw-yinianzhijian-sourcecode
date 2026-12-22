const db = new Promise((resolve, reject) => {
  const request = indexedDB.open('teahouse-writer', 1)
  request.onupgradeneeded = () =>
    request.result.createObjectStore('drafts', { keyPath: 'id' })
  request.onerror = () => reject(request.error)
  request.onsuccess = () => resolve(request.result)
})

export async function drafts(method, ...args) {
  const database = await db
  return new Promise((resolve, reject) => {
    const tx = database.transaction(
      'drafts',
      method === 'getAll' ? 'readonly' : 'readwrite',
    )
    const request = tx.objectStore('drafts')[method](...args)
    tx.oncomplete = () => resolve(request.result)
    tx.onabort = () => reject(tx.error)
  })
}
