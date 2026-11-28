// 風邪を引かないための10の習慣（固定）。チェック項目・目安・やりすぎ注意をここで一元管理する。

export type HabitId =
  | 'food' | 'exercise' | 'sleep' | 'alcohol' | 'smoke'
  | 'humidity' | 'drink' | 'warm' | 'stress' | 'crowd';

export type HabitGroup = 'body' | 'mucosa' | 'mind';

export interface Habit {
  id: HabitId;
  /** チェックリストに出す短い名前 */
  title: string;
  group: HabitGroup;
  /** 今日の画面に出す一行の目安 */
  hint: string;
  /** 習慣タブで出す詳しい目安 */
  details: string[];
  /** やりすぎ・勘違いへの注意 */
  caution?: string;
  /** 線画アイコン（64×64座標のSVG。開発者定義の固定文字列） */
  icon: string;
}

export const GROUP_LABEL: Record<HabitGroup, string> = {
  body: 'からだの土台',
  mucosa: '喉・鼻・体温を守る',
  mind: 'こころと人づきあい',
};

export const GROUPS: HabitGroup[] = ['body', 'mucosa', 'mind'];

const svg = (inner: string): string =>
  `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;

export const HABITS: Habit[] = [
  {
    id: 'food',
    title: 'バランスよく食べた',
    group: 'body',
    hint: 'タンパク質・ビタミンC・D・亜鉛・鉄を食事から',
    details: [
      'タンパク質は体重1kgあたり1gが目安（60kgなら60g）',
      'ビタミンCは1日100mg、ビタミンD・亜鉛（男性11mg・女性8mg）・鉄もバランスよく',
      '1日の摂取カロリーをきちんと確保する',
    ],
    caution: 'サプリなどで必要量以上にとっても予防効果は上がりません。ダイエット中の極端なカロリー制限は、体が省エネモードになり免疫が落ちます。',
    icon: svg('<path d="M12 32 H52"/><path d="M14 32 C14 44 22 52 32 52 C42 52 50 44 50 32"/><path d="M26 24 C26 20 30 20 30 16"/><path d="M36 24 C36 20 40 20 40 16"/>'),
  },
  {
    id: 'exercise',
    title: '30分ほど体を動かした',
    group: 'body',
    hint: 'ウォーキング30分×週5回（週150分）が目安',
    details: [
      '心地よいと感じる中強度の運動（早歩きなど）を1日30分ほど',
      '週5回・合計150分を目安に、血流をよくして免疫細胞を働かせる',
    ],
    caution: 'アスリート並みの激しい運動や筋トレは、疲れとストレスホルモン（コルチゾール）で逆に免疫を下げます。',
    icon: svg('<circle cx="36" cy="12" r="5"/><path d="M34 20 L28 36 L36 42 L34 54"/><path d="M28 36 L20 50"/><path d="M32 24 L22 28 L18 36"/><path d="M33 26 L42 32 L48 28"/>'),
  },
  {
    id: 'sleep',
    title: 'しっかり眠った',
    group: 'body',
    hint: '大人は7〜8時間、子どもは9〜10時間',
    details: [
      '大人は1日7〜8時間、子どもは9〜10時間を目安に',
      '「自分にとって十分」な睡眠時間を毎日確保して、免疫細胞の働きを保つ',
    ],
    icon: svg('<path d="M40 12 C28 14 20 24 20 34 C20 45 29 54 40 54 C46 54 51 51 54 47 C40 48 30 36 40 12 Z"/><path d="M14 14 H22 L14 22 H22"/>'),
  },
  {
    id: 'alcohol',
    title: 'お酒を飲みすぎなかった',
    group: 'body',
    hint: '飲まない日・少なめの日をつくる',
    details: [
      '飲みすぎは睡眠の質を下げ、肝臓にも負担がかかる',
      '飲むなら量を決めて、寝る直前は避ける',
    ],
    caution: 'お酒の飲みすぎは睡眠の質の低下や肝臓への負担を通して、免疫の働きを落とします。',
    icon: svg('<path d="M20 12 H44 L41 30 C40 36 36 40 32 40 C28 40 24 36 23 30 Z"/><path d="M32 40 V52"/><path d="M22 54 H42"/><path d="M22 22 H42"/>'),
  },
  {
    id: 'smoke',
    title: 'たばこを吸わなかった',
    group: 'body',
    hint: '吸わない人も、煙の多い場所を避ければOK',
    details: [
      '喫煙は気道の防御機能をはっきり下げ、呼吸器の感染症にかかりやすくなる',
      '吸わない人は、受動喫煙を避けられたらチェック',
    ],
    caution: '喫煙は気道の防御機能を確実に下げます。やめたい方は「やめログ」アプリとの併用もおすすめです。',
    icon: svg('<rect x="10" y="34" width="38" height="8" rx="2"/><path d="M40 34 V42"/><path d="M54 34 V42"/><path d="M50 28 C50 24 54 22 54 18"/><path d="M14 18 L46 54" />'),
  },
  {
    id: 'humidity',
    title: '加湿・保湿できた',
    group: 'mucosa',
    hint: '室内の湿度40〜60%、外ではマスク',
    details: [
      '室内では加湿器などで湿度40〜60%を保つ',
      '外出時はマスクで鼻や喉の乾燥を防ぐ',
    ],
    icon: svg('<path d="M32 10 C32 10 16 28 16 38 C16 47 23 54 32 54 C41 54 48 47 48 38 C48 28 32 10 32 10 Z"/><path d="M26 40 C26 44 29 47 33 47"/>'),
  },
  {
    id: 'drink',
    title: '温かい飲み物で潤した',
    group: 'mucosa',
    hint: '緑茶や麦茶など温かいお茶をこまめに',
    details: [
      '温かいお茶（緑茶・麦茶など）をこまめに飲んで、喉の乾燥と冷えを防ぐ',
      '喉を冷やさないよう、首まわりも温かく',
    ],
    caution: 'うがいでウイルスを洗い流すには相当な頻度が必要です。うがいだけに頼らず、温かい飲み物での保湿や日々の体調管理を優先しましょう。',
    icon: svg('<path d="M14 26 H44 V40 C44 47 38 52 31 52 H27 C20 52 14 47 14 40 Z"/><path d="M44 30 H48 C52 30 54 33 54 36 C54 40 51 42 48 42 H44"/><path d="M24 10 C22 14 26 16 24 20"/><path d="M34 10 C32 14 36 16 34 20"/>'),
  },
  {
    id: 'warm',
    title: '体を冷やさなかった',
    group: 'mucosa',
    hint: '寒い日は着込み、汗ばんだら1枚ずつ脱ぐ',
    details: [
      '寒い場所や運動を始めるときは、しっかり着込んで体温を下げない',
      '体が温まって汗ばんできたら、1枚ずつ脱いで調節する',
    ],
    icon: svg('<path d="M18 18 C24 22 40 22 46 18"/><path d="M18 18 C14 22 14 28 18 30 C26 34 38 34 46 30 C50 28 50 22 46 18"/><path d="M36 32 V52 H44 V34"/>'),
  },
  {
    id: 'stress',
    title: 'ストレスをためなかった',
    group: 'mind',
    hint: '嫌なことは「成長につながる経験」ととらえ直す',
    details: [
      '嫌な出来事や失敗に出会ったら「自分の成長につながるプラスの経験だ」と捉え直す',
      'ストレスホルモンの分泌をおさえて、免疫を下げない',
      '「とらえ直し」タブで、気持ちを書き出せます',
    ],
    icon: svg('<circle cx="32" cy="32" r="21"/><circle cx="25" cy="28" r="1.5" fill="currentColor" stroke="none"/><circle cx="39" cy="28" r="1.5" fill="currentColor" stroke="none"/><path d="M24 38 C27 42 37 42 40 38"/>'),
  },
  {
    id: 'crowd',
    title: '人混み・感染者を避けた',
    group: 'mind',
    hint: '流行期は人混みを避け、体調の悪い人と距離を',
    details: [
      '流行期は人混みや混雑する時間帯をできるだけ避ける',
      '風邪をひいている人とは距離をとり、近くにいるときはマスクを',
    ],
    icon: svg('<circle cx="22" cy="20" r="6"/><path d="M12 48 V40 C12 34 16 30 22 30 C28 30 32 34 32 40 V48"/><path d="M42 18 V46"/><path d="M50 22 C54 26 54 38 50 42"/>'),
  },
];

export const HABIT_IDS = HABITS.map((h) => h.id);
export const isHabitId = (v: unknown): v is HabitId => typeof v === 'string' && (HABIT_IDS as string[]).includes(v);
export const habitOf = (id: HabitId): Habit => HABITS.find((h) => h.id === id) as Habit;

/** 7割以上チェックできたら「かぜよけできた日」 */
export const ACHIEVE_RATE = 0.7;

/** 運動は週5回が目安 */
export const EXERCISE_WEEKLY_GOAL = 5;

// ===== 体調 =====
export type Condition = 'good' | 'meh' | 'cold';
export const CONDITIONS: Condition[] = ['good', 'meh', 'cold'];
export const CONDITION_LABEL: Record<Condition, string> = {
  good: '元気',
  meh: 'ちょっと不調',
  cold: '風邪ひいた',
};
export const isCondition = (v: unknown): v is Condition => v === 'good' || v === 'meh' || v === 'cold';

export const CONDITION_MESSAGE: Record<Condition, string> = {
  good: '今日も元気。この調子で続けましょう。',
  meh: 'ちょっと不調の日は、睡眠と温かい飲み物を多めに。無理はしないで。',
  cold: 'お大事に。今日はしっかり休むのがいちばんの習慣です。治ったら「元気」でまた数え直しましょう。',
};

// ===== とらえ直しのヒント =====
export const REFRAME_PROMPTS: string[] = [
  'この経験から学べることは？',
  '次に同じことがあったら、どうする？',
  '1年後の自分から見ると、どんな経験？',
  'それでも、よかったことは？',
  'この経験で、何の力が鍛えられた？',
];

// ===== 日替わりの豆知識 =====
export const TIPS: string[] = [
  '風邪予防の基本は、食事・運動・睡眠で免疫をふつうに保つこと。どれか1つを頑張りすぎるより、バランスが大事です。',
  'タンパク質は免疫細胞や抗体の材料。体重1kgあたり1gを目安に、肉・魚・卵・大豆製品から。',
  'ビタミンCの目安は1日100mg。野菜や果物から無理なくとりましょう。サプリで多くとっても予防効果は上がりません。',
  '亜鉛の目安は男性11mg・女性8mg。牡蠣・赤身肉・ナッツなどに多く含まれます。',
  'ダイエット中の極端なカロリー制限は要注意。体が省エネモードになって、免疫の働きが落ちてしまいます。',
  'おすすめは1日30分のウォーキングを週5回。週150分の「心地よい運動」が血流をよくします。',
  '激しすぎる運動や筋トレは、ストレスホルモンが増えて逆に免疫を下げることも。ほどほどがいちばん。',
  '大人の睡眠は7〜8時間、子どもは9〜10時間が目安。眠っている間に免疫細胞が整います。',
  '室内の湿度は40〜60%に。乾燥するとウイルスが漂いやすく、喉や鼻の粘膜も弱ります。',
  '温かい緑茶や麦茶をこまめに。喉の乾燥と冷えをいっぺんに防げます。',
  'うがいだけでウイルスを洗い流すには、かなりの回数が必要。温かい飲み物と体調管理を優先しましょう。',
  '寒い日や運動の始めは、しっかり着込んで。体が温まって汗ばんだら、1枚ずつ脱いで調節します。',
  'お酒の飲みすぎは、睡眠の質を下げ肝臓にも負担に。飲まない日をつくると体が休まります。',
  '喫煙は気道の防御機能を確実に下げます。吸わない人も、煙の多い場所はなるべく避けて。',
  '嫌なことがあったら「成長につながる経験だった」と捉え直してみて。ストレスホルモンをおさえられます。',
  '流行期は混雑する時間帯をずらすだけでも効果的。体調の悪い人とは少し距離をとりましょう。',
  '外出時のマスクは、ウイルス対策だけでなく、鼻や喉の保湿にも役立ちます。',
  '首・手首・足首の「3つの首」を温めると、体温を逃がしにくくなります。',
  '7割できたら合格。全部できない日があっても大丈夫。続けることがいちばんの予防です。',
  '「ちょっと不調」の日は、早めに寝る・温かいものを飲む・人混みを避けるの3つを優先して。',
];
