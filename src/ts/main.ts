import { User } from 'firebase/auth';
import { onAuthChange, loginWithGoogle, logout } from './auth';
import { showToast, openOverlay, closeOverlay, textEl, iconEl, button } from './ui';
import { submitFeedback } from './feedback';
import { todayKey, dateKey, labelOf, daysInMonth, hashString } from './dates';
import {
  HABITS, HabitId, Habit, GROUPS, GROUP_LABEL, TIPS, CONDITIONS, CONDITION_LABEL, CONDITION_MESSAGE,
  Condition, REFRAME_PROMPTS, EXERCISE_WEEKLY_GOAL, ACHIEVE_RATE, habitOf,
} from './habits';
import {
  subscribeDays, setCheck, setCondition, subscribeSettings, saveDisabled,
  subscribeReframes, createReframe, deleteReframe,
} from './store';
import {
  isAchieved, currentStreak, bestStreak, coldFreeDays, weekKeysUntilToday, habitRates,
} from './stats';
import { DayLog, Reframe } from './types';
import { announceRankUp, renderRankCard, celebrate } from './wakuwaku';
import { XP_HINT, computeRank } from './kazeyoke-waku';
import { initClickTracking, track } from './analytics';
import { initTextareas, renderMemoView } from './memo-ui';

initClickTracking();

// ============================================================
// DOM refs
// ============================================================
const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

const loginScreen = $('login-screen');
const appEl = $('app');
const userInfo = $('user-info');
const userAvatar = $<HTMLImageElement>('user-avatar');
const userName = $('user-name');
const btnGoogleLogin = $<HTMLButtonElement>('btn-google-login');
const btnLogout = $<HTMLButtonElement>('btn-logout');

const tabButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.tabs__btn'));
const panels = Array.from(document.querySelectorAll<HTMLElement>('.panel'));

const todayDateEl = $('today-date');
const coldFreeNum = $('coldfree-num');
const coldFreeSub = $('coldfree-sub');
const streakNum = $('streak-num');
const conditionSelect = $('condition-select');
const conditionMessage = $('condition-message');
const progressFill = $('progress-fill');
const progressGoal = $('progress-goal');
const progressText = $('progress-text');
const tipText = $('tip-text');
const todayGroups = $('today-groups');

const statColdFree = $('stat-coldfree');
const statStreak = $('stat-streak');
const statBest = $('stat-best');
const statMonth = $('stat-month');
const calendarTitle = $('calendar-title');
const calendarGrid = $('calendar-grid');
const btnPrevMonth = $<HTMLButtonElement>('btn-prev-month');
const btnNextMonth = $<HTMLButtonElement>('btn-next-month');
const ratesSpan = $('rates-span');
const ratesList = $('rates-list');
const ratesWeak = $('rates-weak');

const reframeForm = $<HTMLFormElement>('reframe-form');
const inputReframeEvent = $<HTMLTextAreaElement>('input-reframe-event');
const inputReframeText = $<HTMLTextAreaElement>('input-reframe-text');
const reframePrompts = $('reframe-prompts');
const btnReframeSubmit = $<HTMLButtonElement>('btn-reframe-submit');
const reframeList = $('reframe-list');
const reframeEmpty = $('reframe-empty');

const habitsList = $('habits-list');

const checkOverlay = $('check-modal-overlay');
const checkModalTitle = $('check-modal-title');
const checkModalSub = $('check-modal-sub');
const checkModalBody = $('check-modal-body');

const confirmOverlay = $('confirm-dialog-overlay');
const confirmTitle = $('confirm-dialog-title');
const confirmText = $('confirm-dialog-text');
const btnConfirmCancel = $<HTMLButtonElement>('btn-confirm-cancel');
const btnConfirmOk = $<HTMLButtonElement>('btn-confirm-ok');

const feedbackBtn = $<HTMLButtonElement>('feedback-btn');
const feedbackOverlay = $('feedback-modal-overlay');
const inputFeedbackMessage = $<HTMLTextAreaElement>('input-feedback-message');
const btnFeedbackClose = $<HTMLButtonElement>('btn-feedback-close');
const btnFeedbackSend = $<HTMLButtonElement>('btn-feedback-send');

// ============================================================
// State
// ============================================================
type Tab = 'today' | 'record' | 'reframe' | 'habits';
const TABS: Tab[] = ['today', 'record', 'reframe', 'habits'];

interface State {
  uid: string | null;
  unsubscribes: (() => void)[];
  days: Map<string, DayLog>;
  disabled: Set<HabitId>;
  reframes: Reframe[];
  loaded: { days: boolean; settings: boolean; reframes: boolean };
  tab: Tab;
  viewYear: number;
  viewMonth: number;
  ratesDays: 7 | 30;
  checkDate: string | null;
  pending: Set<string>;
  confirmAction: (() => Promise<void>) | null;
}

const now = new Date();
const state: State = {
  uid: null,
  unsubscribes: [],
  days: new Map(),
  disabled: new Set(),
  reframes: [],
  loaded: { days: false, settings: false, reframes: false },
  tab: 'today',
  viewYear: now.getFullYear(),
  viewMonth: now.getMonth(),
  ratesDays: 7,
  checkDate: null,
  pending: new Set(),
  confirmAction: null,
};

// ============================================================
// Helpers
// ============================================================
const allLoaded = (): boolean => state.loaded.days && state.loaded.settings && state.loaded.reframes;

const activeHabits = (): Habit[] => HABITS.filter((h) => !state.disabled.has(h.id));

const isDone = (date: string, id: HabitId): boolean => state.days.get(date)?.done.has(id) ?? false;

/** 記録に使う「対象習慣の数」。過去日はその日の記録時点の数を優先する */
function totalFor(date: string): number {
  const live = activeHabits().length;
  if (date === todayKey()) return live;
  const t = state.days.get(date)?.total ?? 0;
  return t > 0 ? t : live;
}

/** 今日は現在の対象習慣で、過去日は記録時点の数でチェック率を出す */
function dayRate(key: string): number {
  const day = state.days.get(key);
  if (!day) return 0;
  if (key === todayKey()) {
    const active = activeHabits();
    if (active.length === 0) return 0;
    const done = active.filter((h) => day.done.has(h.id)).length;
    return Math.min(1, done / active.length);
  }
  return day.total > 0 ? Math.min(1, day.done.size / day.total) : 0;
}

const achievedOn = (key: string): boolean => isAchieved(dayRate(key));

/** 同じキーの処理が進行中なら何もしない（二重送信防止） */
async function withLock(key: string, fn: () => Promise<void>, errorMessage = '保存に失敗しました。通信環境を確認してください'): Promise<boolean> {
  if (state.pending.has(key)) return false;
  state.pending.add(key);
  renderAll();
  try {
    await fn();
    return true;
  } catch (err) {
    console.error(err);
    showToast(errorMessage);
    return false;
  } finally {
    state.pending.delete(key);
    renderAll();
  }
}

function askConfirm(title: string, text: string, okLabel: string, action: () => Promise<void>): void {
  confirmTitle.textContent = title;
  confirmText.textContent = text;
  btnConfirmOk.textContent = okLabel;
  state.confirmAction = action;
  openOverlay(confirmOverlay);
  btnConfirmCancel.focus();
}

function switchTab(tab: Tab): void {
  state.tab = tab;
  renderTabs();
  window.scrollTo({ top: 0 });
}

const exerciseThisWeek = (): number => weekKeysUntilToday().filter((k) => isDone(k, 'exercise')).length;

// ============================================================
// Check rows
// ============================================================
function checkRow(date: string, habit: Habit): HTMLElement {
  const done = isDone(date, habit.id);
  const lockKey = `check:${date}:${habit.id}`;
  const row = document.createElement('button');
  row.type = 'button';
  row.className = `check${done ? ' is-done' : ''}`;
  row.setAttribute('role', 'checkbox');
  row.setAttribute('aria-checked', String(done));
  row.dataset.track = `check_${habit.id}`;
  row.disabled = state.pending.has(lockKey);

  const box = document.createElement('span');
  box.className = 'check__box';
  box.setAttribute('aria-hidden', 'true');

  const body = document.createElement('span');
  body.className = 'check__body';
  body.append(textEl('span', 'check__label', habit.title));
  let hint = habit.hint;
  if (habit.id === 'exercise' && date === todayKey()) {
    hint = `今週 ${exerciseThisWeek()}/${EXERCISE_WEEKLY_GOAL}日・${habit.hint}`;
  }
  body.append(textEl('span', 'check__hint', hint));

  row.append(box, iconEl(habit.icon, 'check__icon'), body);
  row.addEventListener('click', () => {
    const uid = state.uid;
    if (!uid) return;
    const before = achievedOn(date);
    void withLock(lockKey, () => setCheck(uid, date, habit.id, !done, totalFor(date))).then((ok) => {
      if (!ok) return;
      if (!done) track('habit_check', { habit: habit.id });
      if (!done && !before && achievedOn(date) && date === todayKey()) {
        celebrate();
        showToast('今日は「かぜよけできた日」です！');
        track('day_achieved');
      }
    });
  });
  return row;
}

function groupBlock(date: string, group: (typeof GROUPS)[number]): HTMLElement | null {
  const list = activeHabits().filter((h) => h.group === group);
  if (list.length === 0) return null;
  const wrap = document.createElement('div');
  wrap.className = `check-group check-group--${group}`;
  const doneN = list.filter((h) => isDone(date, h.id)).length;
  const head = document.createElement('div');
  head.className = 'check-group__head';
  head.append(
    textEl('h3', 'check-group__title', GROUP_LABEL[group]),
    textEl('span', 'check-group__count', `${doneN}/${list.length}`),
  );
  const body = document.createElement('div');
  body.className = 'check-group__list';
  list.forEach((h) => body.appendChild(checkRow(date, h)));
  wrap.append(head, body);
  if (group === 'mind' && date === todayKey() && list.some((h) => h.id === 'stress')) {
    const link = button('嫌なことがあったら「とらえ直し」を書く →', 'text-link', () => switchTab('reframe'));
    wrap.appendChild(link);
  }
  return wrap;
}

function conditionButtons(date: string, box: HTMLElement): void {
  const current = state.days.get(date)?.condition ?? null;
  const lockKey = `cond:${date}`;
  box.replaceChildren(...CONDITIONS.map((c) => {
    const active = current === c;
    const b = button(CONDITION_LABEL[c], `segmented__btn segmented__btn--${c}${active ? ' is-active' : ''}`, () => {
      const uid = state.uid;
      if (!uid) return;
      const next: Condition | null = active ? null : c;
      void withLock(lockKey, () => setCondition(uid, date, next, totalFor(date))).then((ok) => {
        if (ok && next) track('condition_set', { condition: next });
      });
    });
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(active));
    b.dataset.track = `condition_${c}`;
    b.disabled = state.pending.has(lockKey);
    return b;
  }));
}

// ============================================================
// Render
// ============================================================
function renderTabs(): void {
  tabButtons.forEach((b) => {
    const active = b.dataset.tab === state.tab;
    b.classList.toggle('is-active', active);
    b.setAttribute('aria-selected', String(active));
  });
  panels.forEach((p) => p.classList.toggle('hidden', p.dataset.panel !== state.tab));
}

function renderToday(): void {
  const today = todayKey();
  todayDateEl.textContent = labelOf(today);
  tipText.textContent = TIPS[hashString(today) % TIPS.length];

  const free = coldFreeDays(state.days, today);
  coldFreeNum.textContent = String(free.days);
  const todayCond = state.days.get(today)?.condition ?? null;
  coldFreeSub.textContent = todayCond === 'cold'
    ? '今日は休んで、治ったらまた数えましょう'
    : free.lastCold
      ? `前回の風邪：${labelOf(free.lastCold)}`
      : state.days.size === 0 ? 'チェックか体調を記録すると数え始めます' : '記録を始めた日から数えています';
  streakNum.textContent = String(currentStreak(achievedOn));

  conditionButtons(today, conditionSelect);
  conditionMessage.textContent = todayCond ? CONDITION_MESSAGE[todayCond] : '今日の体調をタップで記録しておくと、「風邪をひかずに◯日」が正確になります。';
  conditionMessage.classList.toggle('is-cold', todayCond === 'cold');

  const active = activeHabits();
  const total = active.length;
  const rate = dayRate(today);
  const doneN = active.filter((h) => isDone(today, h.id)).length;
  progressFill.style.width = `${Math.round(rate * 100)}%`;
  progressFill.classList.toggle('is-achieved', isAchieved(rate));
  progressGoal.style.left = `${ACHIEVE_RATE * 100}%`;
  const need = Math.max(0, Math.ceil(total * ACHIEVE_RATE - 1e-9) - doneN);
  progressText.textContent = total === 0
    ? '「習慣」タブで、数える習慣を選んでください'
    : isAchieved(rate)
      ? `${doneN}/${total} できました。今日は「かぜよけできた日」です`
      : `${doneN}/${total} できました。あと${need}つで「かぜよけできた日」`;

  todayGroups.replaceChildren(...GROUPS.map((g) => groupBlock(today, g)).filter((x): x is HTMLElement => x !== null));
}

function renderRecord(): void {
  const keys = Array.from(state.days.keys());
  const streak = currentStreak(achievedOn);
  statColdFree.textContent = String(coldFreeDays(state.days).days);
  statStreak.textContent = String(streak);
  statBest.textContent = String(Math.max(bestStreak([...keys, todayKey()], achievedOn), streak));

  const { viewYear: y, viewMonth: m } = state;
  calendarTitle.textContent = `${y}年${m + 1}月`;
  const today = todayKey();
  const nDays = daysInMonth(y, m);
  const firstDow = new Date(y, m, 1).getDay();
  const cells: HTMLElement[] = [];
  for (let i = 0; i < firstDow; i++) {
    const blank = document.createElement('span');
    blank.className = 'calendar__cell is-blank';
    cells.push(blank);
  }
  let achievedDays = 0;
  for (let d = 1; d <= nDays; d++) {
    const key = dateKey(new Date(y, m, d));
    const rate = dayRate(key);
    const future = key > today;
    if (!future && isAchieved(rate)) achievedDays++;
    const cond = state.days.get(key)?.condition ?? null;
    const level = rate <= 0 ? 0 : isAchieved(rate) ? 3 : rate >= 0.5 ? 2 : 1;
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = `calendar__cell lv--${level}${key === today ? ' is-today' : ''}${cond ? ` is-${cond}` : ''}`;
    cell.textContent = String(d);
    cell.disabled = future;
    cell.dataset.track = 'calendar_day';
    cell.setAttribute('aria-label', `${labelOf(key)} チェック率${Math.round(rate * 100)}%${cond ? `・${CONDITION_LABEL[cond]}` : ''}`);
    cell.addEventListener('click', () => openCheckModal(key));
    cells.push(cell);
  }
  calendarGrid.replaceChildren(...cells);
  btnNextMonth.disabled = new Date(y, m + 1, 1) > new Date();
  statMonth.textContent = String(achievedDays);

  // 習慣ごとの達成率
  const active = activeHabits();
  const { rates, span } = habitRates(state.days, active.map((h) => h.id), state.ratesDays);
  ratesSpan.querySelectorAll<HTMLButtonElement>('.chip').forEach((c) => {
    c.classList.toggle('is-active', Number(c.dataset.days) === state.ratesDays);
  });
  ratesList.replaceChildren(...active.map((h) => {
    const r = rates.get(h.id) ?? 0;
    const row = document.createElement('div');
    row.className = 'rate-row';
    const head = document.createElement('div');
    head.className = 'rate-row__head';
    head.append(iconEl(h.icon, 'rate-row__icon'), textEl('span', 'rate-row__name', h.title), textEl('span', 'rate-row__pct', `${Math.round(r * 100)}%`));
    const bar = document.createElement('div');
    bar.className = 'rate-row__bar';
    const fill = document.createElement('span');
    fill.style.width = `${Math.round(r * 100)}%`;
    bar.appendChild(fill);
    row.append(head, bar);
    return row;
  }));
  if (span === 0 || active.length === 0) {
    ratesWeak.textContent = 'チェックを始めると、習慣ごとの達成率が出ます。';
  } else {
    const weakest = active.reduce((a, b) => ((rates.get(b.id) ?? 0) < (rates.get(a.id) ?? 0) ? b : a));
    const w = rates.get(weakest.id) ?? 0;
    ratesWeak.textContent = w >= ACHIEVE_RATE
      ? `直近${span}日、どの習慣も7割以上できています。すばらしい！`
      : `直近${span}日でいちばん手薄なのは「${weakest.title}」（${Math.round(w * 100)}%）。目安：${weakest.hint}`;
  }
}

function renderReframes(): void {
  reframeEmpty.classList.toggle('hidden', !(state.loaded.reframes && state.reframes.length === 0));
  btnReframeSubmit.disabled = state.pending.has('reframe');
  reframeList.replaceChildren(...state.reframes.map((r) => {
    const card = document.createElement('article');
    card.className = 'reframe-card';
    const head = document.createElement('div');
    head.className = 'reframe-card__head';
    const d = new Date(r.createdAt);
    head.appendChild(textEl('span', 'reframe-card__date', labelOf(dateKey(d))));
    const del = button('削除', 'btn btn--ghost btn--sm is-danger', () => {
      askConfirm('とらえ直しを削除しますか？', '削除すると元に戻せません。', '削除する', async () => {
        const uid = state.uid;
        if (!uid) return;
        const ok = await withLock(`reframe:${r.id}`, () => deleteReframe(uid, r.id), '削除に失敗しました');
        if (ok) showToast('削除しました');
      });
    });
    del.disabled = state.pending.has(`reframe:${r.id}`);
    head.appendChild(del);

    const eventBlock = document.createElement('div');
    eventBlock.className = 'reframe-card__block';
    eventBlock.appendChild(textEl('p', 'reframe-card__label', 'あったこと'));
    const eventView = document.createElement('div');
    renderMemoView(eventView, r.event, { clampLines: 3 });
    eventBlock.appendChild(eventView);

    const reBlock = document.createElement('div');
    reBlock.className = 'reframe-card__block reframe-card__block--plus';
    reBlock.appendChild(textEl('p', 'reframe-card__label', 'とらえ直すと'));
    const reView = document.createElement('div');
    renderMemoView(reView, r.reframe, { clampLines: 4 });
    reBlock.appendChild(reView);

    card.append(head, eventBlock, reBlock);
    return card;
  }));
}

function renderHabits(): void {
  habitsList.replaceChildren(...HABITS.map((h, i) => {
    const off = state.disabled.has(h.id);
    const card = document.createElement('article');
    card.className = `habit-card${off ? ' is-off' : ''}`;

    const head = document.createElement('div');
    head.className = 'habit-card__head';
    head.append(
      textEl('span', 'habit-card__num', String(i + 1)),
      iconEl(h.icon, 'habit-card__icon'),
      textEl('h3', 'habit-card__title', h.title),
    );
    const lockKey = 'settings';
    const toggle = button(off ? '数えていません' : '毎日チェック中', `habit-card__toggle${off ? '' : ' is-on'}`, () => {
      const uid = state.uid;
      if (!uid) return;
      const next = new Set(state.disabled);
      if (off) next.delete(h.id);
      else next.add(h.id);
      if (next.size >= HABITS.length) {
        showToast('1つ以上の習慣を残してください');
        return;
      }
      void withLock(lockKey, () => saveDisabled(uid, HABITS.map((x) => x.id).filter((id) => next.has(id)))).then((ok) => {
        if (ok) showToast(off ? `「${h.title}」を毎日のチェックに戻しました` : `「${h.title}」を数えないようにしました`);
      });
    });
    toggle.setAttribute('aria-pressed', String(!off));
    toggle.dataset.track = `habit_toggle_${h.id}`;
    toggle.disabled = state.pending.has(lockKey);
    head.appendChild(toggle);

    const list = document.createElement('ul');
    list.className = 'habit-card__details';
    h.details.forEach((t) => list.appendChild(textEl('li', '', t)));
    card.append(head, list);
    if (h.caution) {
      const c = document.createElement('div');
      c.className = 'habit-card__caution';
      c.append(textEl('span', 'habit-card__caution-label', 'やりすぎ・思い込みに注意'), textEl('p', '', h.caution));
      card.appendChild(c);
    }
    return card;
  }));
}

function renderCheckModal(): void {
  const date = state.checkDate;
  if (!date) return;
  checkModalTitle.textContent = labelOf(date);
  checkModalSub.textContent = `チェック率 ${Math.round(dayRate(date) * 100)}%${achievedOn(date) ? '・かぜよけできた日' : ''}`;
  const condBox = document.createElement('div');
  condBox.className = 'segmented condition-select';
  condBox.setAttribute('role', 'radiogroup');
  conditionButtons(date, condBox);
  const condWrap = document.createElement('div');
  condWrap.className = 'field';
  condWrap.append(textEl('span', 'field__label', 'この日の体調'), condBox);
  checkModalBody.replaceChildren(condWrap, ...GROUPS.map((g) => groupBlock(date, g)).filter((x): x is HTMLElement => x !== null));
}

// ランク（称号）。記録がすべて読み込まれてから判定する（読み込み前の0件で保存してしまわないため）
function renderRank(): void {
  const box = document.getElementById('rank-box');
  if (!box || !state.uid || !allLoaded()) return;
  const r = computeRank(state.days, achievedOn, state.reframes.length);
  renderRankCard(box, r, XP_HINT);
  announceRankUp(`kazeyoke-rank-${state.uid}`, r, true, `Lv.${r.level} になりました。毎日の小さな習慣が、風邪に負けない体をつくっています。`);
}

function renderAll(): void {
  renderRank();
  renderTabs();
  renderToday();
  renderRecord();
  renderReframes();
  renderHabits();
  renderCheckModal();
}

// ============================================================
// Reframe form
// ============================================================
reframePrompts.replaceChildren(...REFRAME_PROMPTS.map((p, i) => {
  const b = button(p, 'chip', () => {
    inputReframeText.placeholder = `${p}（例：次は早めに相談すれば大丈夫、と分かった）`;
    reframePrompts.querySelectorAll('.chip').forEach((c) => c.classList.remove('is-active'));
    b.classList.add('is-active');
    inputReframeText.focus();
  });
  b.dataset.track = `reframe_prompt_${i}`;
  return b;
}));

reframeForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const uid = state.uid;
  if (!uid) return;
  const event = inputReframeEvent.value.trim();
  const reframe = inputReframeText.value.trim();
  if (!event) {
    showToast('あったことを入力してください');
    inputReframeEvent.focus();
    return;
  }
  if (!reframe) {
    showToast('とらえ直した言葉を入力してください');
    inputReframeText.focus();
    return;
  }
  void withLock('reframe', () => createReframe(uid, event, reframe)).then((ok) => {
    if (!ok) return;
    reframeForm.reset();
    reframePrompts.querySelectorAll('.chip').forEach((c) => c.classList.remove('is-active'));
    track('reframe_create');
    // とらえ直せたら、今日の「ストレスをためなかった」もチェックする（対象のときだけ）
    const today = todayKey();
    if (!state.disabled.has('stress') && !isDone(today, 'stress')) {
      void setCheck(uid, today, 'stress', true, totalFor(today)).catch((err) => console.error(err));
      showToast(`とらえ直せました。今日の「${habitOf('stress').title}」もチェックしました`);
    } else {
      showToast('とらえ直せました。えらい！');
    }
  });
});

// ============================================================
// Check modal
// ============================================================
function openCheckModal(date: string): void {
  state.checkDate = date;
  renderCheckModal();
  openOverlay(checkOverlay);
}

function closeCheckModal(): void {
  state.checkDate = null;
  closeOverlay(checkOverlay);
}

// ============================================================
// Events
// ============================================================
tabButtons.forEach((b) => b.addEventListener('click', () => {
  const t = b.dataset.tab as Tab;
  switchTab(TABS.includes(t) ? t : 'today');
}));

ratesSpan.querySelectorAll<HTMLButtonElement>('.chip').forEach((c) => c.addEventListener('click', () => {
  state.ratesDays = Number(c.dataset.days) === 30 ? 30 : 7;
  renderRecord();
}));

function shiftMonth(delta: number): void {
  const d = new Date(state.viewYear, state.viewMonth + delta, 1);
  if (d > new Date()) return;
  state.viewYear = d.getFullYear();
  state.viewMonth = d.getMonth();
  renderRecord();
}
btnPrevMonth.addEventListener('click', () => shiftMonth(-1));
btnNextMonth.addEventListener('click', () => shiftMonth(1));

$('btn-check-close').addEventListener('click', closeCheckModal);
$('btn-check-done').addEventListener('click', closeCheckModal);

btnConfirmCancel.addEventListener('click', () => {
  state.confirmAction = null;
  closeOverlay(confirmOverlay);
});
btnConfirmOk.addEventListener('click', async () => {
  const action = state.confirmAction;
  state.confirmAction = null;
  closeOverlay(confirmOverlay);
  if (action) await action();
});

// 背景クリック・Escで閉じる（確認ダイアログを最優先）
const overlayClosers: [HTMLElement, () => void][] = [
  [confirmOverlay, () => { state.confirmAction = null; closeOverlay(confirmOverlay); }],
  [checkOverlay, closeCheckModal],
  [feedbackOverlay, () => closeOverlay(feedbackOverlay)],
];
overlayClosers.forEach(([overlay, close]) => {
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  const open = overlayClosers.find(([o]) => o.classList.contains('is-open'));
  if (open) open[1]();
});

// Feedback
feedbackBtn.addEventListener('click', () => {
  openOverlay(feedbackOverlay);
  inputFeedbackMessage.focus();
});
btnFeedbackClose.addEventListener('click', () => closeOverlay(feedbackOverlay));
btnFeedbackSend.addEventListener('click', async () => {
  const message = inputFeedbackMessage.value.trim();
  if (!message) {
    showToast('メッセージを入力してください');
    return;
  }
  if (btnFeedbackSend.disabled) return;
  btnFeedbackSend.disabled = true;
  btnFeedbackSend.textContent = '送信中…';
  const ok = await submitFeedback(message);
  btnFeedbackSend.disabled = false;
  btnFeedbackSend.textContent = '送信する';
  if (ok) {
    inputFeedbackMessage.value = '';
    closeOverlay(feedbackOverlay);
    showToast('送信しました。ありがとうございます！');
    track('feedback_send');
  } else {
    showToast('送信に失敗しました。時間をおいて再度お試しください');
  }
});

// 日付が変わったら表示を更新（開きっぱなし対策）
let lastDay = todayKey();
window.setInterval(() => {
  const t = todayKey();
  if (t !== lastDay) {
    lastDay = t;
    renderAll();
  }
}, 60000);

// ============================================================
// Auth
// ============================================================
btnGoogleLogin.addEventListener('click', async () => {
  if (btnGoogleLogin.disabled) return;
  btnGoogleLogin.disabled = true;
  try {
    await loginWithGoogle();
    track('login');
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
      console.error(err);
      showToast('ログインに失敗しました。もう一度お試しください');
    }
  } finally {
    btnGoogleLogin.disabled = false;
  }
});

btnLogout.addEventListener('click', async () => {
  try {
    await logout();
  } catch (err) {
    console.error(err);
    showToast('ログアウトに失敗しました');
  }
});

const onLoadError = (err: Error): void => {
  console.error(err);
  showToast('データの読み込みに失敗しました。再読み込みしてください');
};

function onLogin(user: User): void {
  state.uid = user.uid;
  loginScreen.classList.add('hidden');
  appEl.classList.remove('hidden');
  userInfo.classList.remove('hidden');
  userAvatar.src = user.photoURL ?? '';
  userAvatar.classList.toggle('hidden', !user.photoURL);
  userAvatar.alt = user.displayName ?? '';
  userName.textContent = user.displayName ?? '';
  state.unsubscribes = [
    subscribeDays(user.uid, (days) => {
      state.days = days;
      state.loaded.days = true;
      renderAll();
    }, onLoadError),
    subscribeSettings(user.uid, (s) => {
      state.disabled = new Set(s.disabled);
      state.loaded.settings = true;
      renderAll();
    }, onLoadError),
    subscribeReframes(user.uid, (list) => {
      state.reframes = list;
      state.loaded.reframes = true;
      renderAll();
    }, onLoadError),
  ];
  renderAll();
}

function onLogout(): void {
  state.unsubscribes.forEach((u) => u());
  state.unsubscribes = [];
  state.uid = null;
  state.days = new Map();
  state.disabled = new Set();
  state.reframes = [];
  state.loaded = { days: false, settings: false, reframes: false };
  [checkOverlay, confirmOverlay].forEach(closeOverlay);
  state.checkDate = null;
  document.getElementById('rank-box')?.classList.add('hidden');
  appEl.classList.add('hidden');
  loginScreen.classList.remove('hidden');
  userInfo.classList.add('hidden');
}

onAuthChange((user) => (user ? onLogin(user) : onLogout()));

// メモ欄（自動で広がる＋文字数表示）
initTextareas();

