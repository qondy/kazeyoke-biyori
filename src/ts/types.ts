import { Condition, HabitId } from './habits';

/** users/{uid}/days/{YYYY-MM-DD} */
export interface DayLog {
  date: string;
  /** チェックした習慣 */
  done: Set<HabitId>;
  /** 記録時点の対象習慣の数（過去日の達成率計算用） */
  total: number;
  /** その日の体調（未記録なら null） */
  condition: Condition | null;
}

/** users/{uid}/reframes/{id} とらえ直しメモ */
export interface Reframe {
  id: string;
  event: string;
  reframe: string;
  createdAt: number;
}

/** users/{uid}/meta/settings */
export interface Settings {
  /** 自分には当てはまらないので数えない習慣 */
  disabled: HabitId[];
}
