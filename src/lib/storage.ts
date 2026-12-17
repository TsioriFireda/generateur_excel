const DB_NAME = "produits-db"
const STORE_NAME = "produits"
const LS_KEY = "data"

function openDB(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, 1)

        request.onupgradeneeded = () => {
            const db = request.result
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME)
            }
        }

        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
    })
}

export async function loadProducts<T>(): Promise<T[]> {
    try {
        const db = await openDB()

        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, "readonly")
            const store = tx.objectStore(STORE_NAME)
            const req = store.get("all")

            req.onsuccess = () => {
                const data = req.result

                if (Array.isArray(data) && data.length > 0) {
                    resolve(data)
                    return
                }

                // Migration depuis localStorage
                try {
                    const raw = localStorage.getItem(LS_KEY)
                    if (raw) {
                        const parsed = JSON.parse(raw)
                        resolve(Array.isArray(parsed) ? parsed : [])
                    } else {
                        resolve([])
                    }
                } catch {
                    resolve([])
                }
            }

            req.onerror = () => reject(req.error)
        })
    } catch {
        // Fallback localStorage
        try {
            const raw = localStorage.getItem(LS_KEY)
            return raw ? JSON.parse(raw) : []
        } catch {
            return []
        }
    }
}

export async function saveProducts<T>(data: T[]): Promise<void> {
    try {
        const db = await openDB()

        await new Promise<void>((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, "readwrite")
            const store = tx.objectStore(STORE_NAME)
            store.put(data, "all")

            tx.oncomplete = () => resolve()
            tx.onerror = () => reject(tx.error)
        })

        // On garde aussi une copie localStorage (compatibilité)
        localStorage.setItem(LS_KEY, JSON.stringify(data))
    } catch {
        localStorage.setItem(LS_KEY, JSON.stringify(data))
    }
}