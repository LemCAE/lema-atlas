import { computed, ref } from 'vue';
import { local } from './atlas';

export type Mastery = 'new' | 'learning' | 'mastered';
export interface Progress {
  id: string;
  mastery: Mastery;
  recallCount: number;
  attempts: number;
  correct: number;
  updatedAt: number;
}

export const masteryLabels: Record<Mastery, string> = { new: '未学习', learning: '需巩固', mastered: '已掌握' };
export const masteryOptions = Object.keys(masteryLabels) as Mastery[];
const progress = ref<Record<string, Progress>>({});
const loading = ref(true);
const error = ref('');
const databaseName = `lematlas-progress-${local ? 'local' : 'public'}`;
let opening: Promise<IDBDatabase> | undefined;
let initialRead: Promise<void> | undefined;

function openDatabase() {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('progress', { keyPath: 'id' });
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => { database.close(); opening = undefined; };
      resolve(database);
    };
    request.onerror = () => reject(request.error);
  });
  return opening;
}

function readAll() {
  initialRead ??= (async () => {
    try {
      const db = await openDatabase();
      const records = await new Promise<Progress[]>((resolve, reject) => {
        const request = db.transaction('progress').objectStore('progress').getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      progress.value = Object.fromEntries(records.map(record => [record.id, record]));
    } catch {
      error.value = '无法读取本机学习记录。请检查浏览器是否允许本站使用本地存储。';
    } finally { loading.value = false; }
  })();
  return initialRead;
}

type ProgressAction = { mastery: Mastery } | { recall: true } | { correct: boolean };

async function recordAction(id: string, action: ProgressAction) {
  await readAll();
  try {
    const db = await openDatabase();
    const saved = await new Promise<Progress>((resolve, reject) => {
      const transaction = db.transaction('progress', 'readwrite');
      const store = transaction.objectStore('progress');
      const request = store.get(id);
      let item: Progress;
      request.onsuccess = () => {
        const previous: Progress = request.result ?? { id, mastery: 'new', recallCount: 0, attempts: 0, correct: 0, updatedAt: 0 };
        item = { ...previous, updatedAt: Date.now() };
        if ('mastery' in action) item.mastery = action.mastery;
        if ('recall' in action) item.recallCount += 1;
        if ('correct' in action) { item.attempts += 1; item.correct += Number(action.correct); }
        store.put(item);
      };
      transaction.oncomplete = () => resolve(item);
      transaction.onabort = () => reject(transaction.error);
    });
    progress.value = { ...progress.value, [id]: saved };
    error.value = '';
    return true;
  } catch {
    error.value = '未能保存学习记录。请检查本地存储设置后重试。';
    return false;
  }
}

export function useProgress() {
  void readAll();
  return { progress: computed(() => progress.value), loading: computed(() => loading.value), error: computed(() => error.value), recordAction };
}
