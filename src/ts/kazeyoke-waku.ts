// かぜよけ日和のワクワク要素: かぜよけできた日・チェック・とらえ直しの積み上げで、ランク（称号）が上がる。
// 保存データは増やさず、記録から計算する。
import { DayLog } from './types';
import { RankDef, RankState, rankOf } from './wakuwaku';

export const RANKS: RankDef[] = [
  { name: 'かぜよけ見習い', min: 0 },
  { name: 'ひきはじめ知らず', min: 100 },
  { name: '元気の番人', min: 300 },
  { name: '免疫の守り手', min: 600 },
  { name: '鉄壁ボディ', min: 1000 },
  { name: 'かぜ知らずの達人', min: 1600 },
];

export const XP_HINT = 'かぜよけできた日 +10 / チェック1つ +1 / とらえ直し +5';

export function computeRank(
  days: Map<string, DayLog>,
  achievedOn: (key: string) => boolean,
  reframeCount: number,
): RankState {
  let xp = reframeCount * 5;
  days.forEach((d, key) => {
    xp += d.done.size;
    if (achievedOn(key)) xp += 10;
  });
  return rankOf(xp, RANKS);
}
