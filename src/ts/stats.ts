import { addDays, parseKey, todayKey } from './dates';
import { ACHIEVE_RATE, HabitId } from './habits';
import { DayLog } from './types';

export const isAchieved = (rate: number): boolean => rate >= ACHIEVE_RATE - 1e-9;

/** 今日（未達成なら昨日）からさかのぼった達成日の連続日数 */
export function currentStreak(achieved: (key: string) => boolean): number {
  let key = todayKey();
  if (!achieved(key)) key = addDays(key, -1);
  let n = 0;
  while (achieved(key) && n < 3650) {
    n++;
    key = addDays(key, -1);
  }
  return n;
}

/** 記録のある日から最長の連続日数を求める */
export function bestStreak(keys: string[], achieved: (key: string) => boolean): number {
  const sorted = Array.from(new Set(keys)).filter(achieved).sort();
  let best = 0;
  let run = 0;
  let prev = '';
  sorted.forEach((k) => {
    run = prev && addDays(prev, 1) === k ? run + 1 : 1;
    best = Math.max(best, run);
    prev = k;
  });
  return best;
}

export const daysBetween = (from: string, to: string): number =>
  Math.round((parseKey(to).getTime() - parseKey(from).getTime()) / 86400000);

export const firstRecordKey = (days: Map<string, DayLog>): string | null => {
  let first: string | null = null;
  days.forEach((_d, k) => { if (first === null || k < first) first = k; });
  return first;
};

export interface ColdFree {
  /** 風邪をひかずに過ごした日数 */
  days: number;
  /** 最後に風邪をひいた日（記録がなければ null） */
  lastCold: string | null;
}

/**
 * 「風邪をひかずに◯日」。最後に「風邪ひいた」を記録した日の翌日から今日までの日数。
 * 風邪の記録がなければ、記録を始めた日から数える。今日が「風邪ひいた」なら 0。
 */
export function coldFreeDays(days: Map<string, DayLog>, today = todayKey()): ColdFree {
  let lastCold: string | null = null;
  days.forEach((d, k) => {
    if (d.condition === 'cold' && k <= today && (lastCold === null || k > lastCold)) lastCold = k;
  });
  if (lastCold !== null) return { days: Math.max(0, daysBetween(lastCold, today)), lastCold };
  const first = firstRecordKey(days);
  if (first === null || first > today) return { days: 0, lastCold: null };
  return { days: daysBetween(first, today) + 1, lastCold: null };
}

/** 月曜はじまりの今週の日付キー（今日まで） */
export function weekKeysUntilToday(today = todayKey()): string[] {
  const dow = (parseKey(today).getDay() + 6) % 7; // 月=0
  const keys: string[] = [];
  for (let i = dow; i >= 0; i--) keys.push(addDays(today, -i));
  return keys;
}

/**
 * 直近 n 日の習慣ごとの達成率。記録を始めた日より前は数えない（始めたばかりで低く出ないように）
 */
export function habitRates(days: Map<string, DayLog>, ids: HabitId[], n: number, today = todayKey()): { rates: Map<HabitId, number>; span: number } {
  const first = firstRecordKey(days);
  const span = first === null ? 0 : Math.max(1, Math.min(n, daysBetween(first, today) + 1));
  const counts = new Map<HabitId, number>(ids.map((id) => [id, 0]));
  for (let i = 0; i < span; i++) {
    const d = days.get(addDays(today, -i));
    if (!d) continue;
    d.done.forEach((id) => { if (counts.has(id)) counts.set(id, (counts.get(id) ?? 0) + 1); });
  }
  const rates = new Map<HabitId, number>();
  counts.forEach((c, id) => rates.set(id, span ? c / span : 0));
  return { rates, span };
}
