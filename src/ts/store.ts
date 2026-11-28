import {
  collection, doc, onSnapshot, setDoc, addDoc, deleteDoc, deleteField,
  serverTimestamp, Timestamp, query, orderBy, limit,
} from 'firebase/firestore';
import { db } from './firebase';
import { Condition, HabitId, isCondition, isHabitId } from './habits';
import { DayLog, Reframe, Settings } from './types';

type ErrorHandler = (err: Error) => void;

const toMillis = (v: unknown): number => (v instanceof Timestamp ? v.toMillis() : Date.now());
const isDateKey = (v: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(v);

// ===== 日ごとの記録 =====
export function subscribeDays(uid: string, onData: (days: Map<string, DayLog>) => void, onError: ErrorHandler): () => void {
  return onSnapshot(collection(db, 'users', uid, 'days'), (snap) => {
    const map = new Map<string, DayLog>();
    snap.forEach((d) => {
      if (!isDateKey(d.id)) return;
      const data = d.data();
      const done = new Set<HabitId>();
      if (data.done && typeof data.done === 'object') {
        Object.entries(data.done as Record<string, unknown>).forEach(([k, v]) => {
          if (v === true && isHabitId(k)) done.add(k);
        });
      }
      const total = typeof data.total === 'number' && data.total > 0 ? Math.floor(data.total) : 0;
      map.set(d.id, { date: d.id, done, total, condition: isCondition(data.condition) ? data.condition : null });
    });
    onData(map);
  }, onError);
}

/** その日の習慣のチェックを付け外しする。total は記録時点の対象習慣の数 */
export function setCheck(uid: string, date: string, habit: HabitId, on: boolean, total: number): Promise<void> {
  return setDoc(doc(db, 'users', uid, 'days', date), {
    done: { [habit]: on ? true : deleteField() },
    total,
    updatedAt: serverTimestamp(),
  }, { merge: true });
}

export function setCondition(uid: string, date: string, condition: Condition | null, total: number): Promise<void> {
  return setDoc(doc(db, 'users', uid, 'days', date), {
    condition: condition ?? deleteField(),
    total,
    updatedAt: serverTimestamp(),
  }, { merge: true });
}

// ===== 設定 =====
export function subscribeSettings(uid: string, onData: (s: Settings) => void, onError: ErrorHandler): () => void {
  return onSnapshot(doc(db, 'users', uid, 'meta', 'settings'), (snap) => {
    const data = snap.data();
    const disabled = Array.isArray(data?.disabled) ? (data?.disabled as unknown[]).filter(isHabitId) : [];
    onData({ disabled });
  }, onError);
}

export function saveDisabled(uid: string, disabled: HabitId[]): Promise<void> {
  return setDoc(doc(db, 'users', uid, 'meta', 'settings'), { disabled, updatedAt: serverTimestamp() }, { merge: true });
}

// ===== とらえ直し =====
export const REFRAME_LIMIT = 200;

export function subscribeReframes(uid: string, onData: (list: Reframe[]) => void, onError: ErrorHandler): () => void {
  const q = query(collection(db, 'users', uid, 'reframes'), orderBy('createdAt', 'desc'), limit(REFRAME_LIMIT));
  return onSnapshot(q, (snap) => {
    const list: Reframe[] = [];
    snap.forEach((d) => {
      const data = d.data();
      if (typeof data.event !== 'string' || typeof data.reframe !== 'string') return;
      list.push({ id: d.id, event: data.event, reframe: data.reframe, createdAt: toMillis(data.createdAt) });
    });
    onData(list);
  }, onError);
}

export async function createReframe(uid: string, event: string, reframe: string): Promise<void> {
  await addDoc(collection(db, 'users', uid, 'reframes'), { event, reframe, createdAt: serverTimestamp() });
}

export function deleteReframe(uid: string, id: string): Promise<void> {
  return deleteDoc(doc(db, 'users', uid, 'reframes', id));
}
