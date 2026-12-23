import type { StoredImage } from '../types';

const DB_NAME = 'bildwerk';
const DB_VERSION = 1;
const STORE_NAME = 'images';

let databasePromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (!('indexedDB' in window)) {
    return Promise.reject(
      new Error(
        'Dieser Browser unterstützt keine lokale Bildspeicherung (IndexedDB).',
      ),
    );
  }

  if (databasePromise) return databasePromise;

  databasePromise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => {
        database.close();
        databasePromise = null;
      };
      resolve(database);
    };
    request.onerror = () => {
      databasePromise = null;
      reject(
        request.error ??
          new Error('Die lokale Bilddatenbank konnte nicht geöffnet werden.'),
      );
    };
    request.onblocked = () => {
      databasePromise = null;
      reject(
        new Error(
          'Die lokale Bilddatenbank ist blockiert. Schließe andere Tabs dieser App und lade die Seite neu.',
        ),
      );
    };
  });

  return databasePromise;
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Die Speicheranfrage ist fehlgeschlagen.'));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(
        transaction.error ??
          new Error('Die Speicheranfrage ist fehlgeschlagen.'),
      );
    transaction.onabort = () =>
      reject(
        transaction.error ?? new Error('Die Speicheranfrage wurde abgebrochen.'),
      );
  });
}

export function isStorageFullError(error: unknown): boolean {
  if (error instanceof DOMException) {
    return (
      error.name === 'QuotaExceededError' ||
      error.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      error.code === 22
    );
  }
  return (
    error instanceof Error &&
    /quota|storage full|speicher voll/i.test(error.message)
  );
}

export async function listImages(): Promise<StoredImage[]> {
  const database = await openDatabase();
  const transaction = database.transaction(STORE_NAME, 'readonly');
  const images = await requestResult<StoredImage[]>(
    transaction.objectStore(STORE_NAME).getAll(),
  );
  return images.sort((a, b) => b.createdAt - a.createdAt);
}

export async function saveImage(image: StoredImage): Promise<void> {
  const database = await openDatabase();
  const transaction = database.transaction(STORE_NAME, 'readwrite');
  transaction.objectStore(STORE_NAME).put(image);
  await transactionDone(transaction);
}

export async function deleteImage(id: string): Promise<void> {
  const database = await openDatabase();
  const transaction = database.transaction(STORE_NAME, 'readwrite');
  transaction.objectStore(STORE_NAME).delete(id);
  await transactionDone(transaction);
}

export async function clearImages(): Promise<void> {
  const database = await openDatabase();
  const transaction = database.transaction(STORE_NAME, 'readwrite');
  transaction.objectStore(STORE_NAME).clear();
  await transactionDone(transaction);
}
