import type { Content } from "@/lib/content";

/** Unpublished work. Files are kept by their path in the repository. */
export interface StoredDraft {
  revision: string;
  base: Content;
  content: Content;
  files: Record<string, Blob>;
}

const DATABASE = "portfolio-admin";
const STORE = "drafts";

/** Runs one request in the browser's database, which can hold files and survives a reload. */
function withStore<Result>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<Result>): Promise<Result> {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open(DATABASE, 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore(STORE);
    opening.onerror = () => reject(opening.error);
    opening.onsuccess = () => {
      const database = opening.result;
      const transaction = database.transaction(STORE, mode);
      const request = action(transaction.objectStore(STORE));
      transaction.oncomplete = () => {
        database.close();
        resolve(request.result);
      };
      transaction.onerror = () => {
        database.close();
        reject(transaction.error);
      };
    };
  });
}

/** Reads the draft for a branch. Every branch has its own, so a preview never mixes with the live site. */
export const loadDraft = (branch: string): Promise<StoredDraft | undefined> => withStore("readonly", (store) => store.get(branch));

export const saveDraft = (branch: string, draft: StoredDraft): Promise<IDBValidKey> => withStore("readwrite", (store) => store.put(draft, branch));

export const clearDraft = (branch: string): Promise<undefined> => withStore("readwrite", (store) => store.delete(branch));
