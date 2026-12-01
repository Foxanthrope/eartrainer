import { device } from "@shared/device";
import { loadValues, type SettingsValues } from "@shared/settings";
import { generateXpm2 } from "@busy-app/busy-lib";
import manifest from "./appmeta/manifest.json";
import { LANGS, tr, shortName, longName, CHORD_IDS, type Lang } from "./texts";
import { pixGrid } from "./pixfont";

/*
 * Ear Trainer: a few minutes of ear training a day, at the desk.
 *
 * - The bar plays an interval (two notes) or a chord; the wheel picks its name, OK answers, START plays it again.
 * - It starts with a few easy ones (octave, fifth, major third; major and minor chords) and opens the next one when
 *   17 of the last 20 answers were right.
 * - The ones you miss come back more often. After a mistake, the wheel plays your answer and the right one in turn.
 * - A goal a day (20 by default) and the days in a row it was reached; per-item scores on the back.
 *
 * Sound: the BUSY Bar plays one .snd at a time (a new one cuts the one playing), raw 16-bit mono PCM at 44100 Hz, from
 * the app's sounds/ folder. Notes one after another are separate files; notes together are mixed in advance.
 */

const APP = manifest.id;
const STORE_KEY = "ear_state";
const MIN = 60000;
const GAP_MS = 750; // between the two notes of an interval played one after the other
const RIGHT_MS = 1600; // "Yes!" before the next question
const NEW_MS = 4500; // a newly opened interval or chord, shown and played
const OPEN_AFTER = 20; // answers looked at to open the next item...
const OPEN_RIGHT = 17; // ...and how many of them must be right
const HISTORY = 10; // answers kept per item
const TIME_CHECK_MS = 10 * MIN;

type Mode = "intervals" | "chords";
type How = "up" | "down" | "together";
const MODES: Mode[] = ["intervals", "chords"];
// The order items open in: the easiest first.
const OPEN_ORDER: Record<Mode, string[]> = {
  intervals: ["12", "7", "4", "5", "3", "2", "9", "10", "8", "1", "11", "6"],
  chords: [...CHORD_IDS],
};
const START_LEVEL: Record<Mode, number> = { intervals: 3, chords: 2 };
// The lowest and highest notes the app has (C3 to E5), and the roots of the notes mixed in advance.
const LOW = 48;
const HIGH = 76;
const ROOTS = [48, 50, 53, 55];

type ModeStats = { level: number; hist: Record<string, string>; recent: string };
type Question = { mode: Mode; item: string; how: How; root: number };

const state = {
  lang: "en" as Lang,
  howSetting: "mixed" as How | "mixed",
  goal: 20,
  all: false, // every item open from the start (for musicians)
  modeIndex: 0,
  phase: "menu" as "menu" | "ask" | "right" | "wrong" | "new",
  q: null as Question | null,
  cursor: 0,
  chosen: "",
  compare: 0, // after a mistake: 0 plays the right answer next, 1 yours
  phaseUntil: 0, // ms (real): when "Yes!" or "New!" ends
  newItem: "",
  asked: 0, // questions in this session
  run: 0, // right answers in a row
  stats: { intervals: { level: 3, hist: {}, recent: "" }, chords: { level: 2, hist: {}, recent: "" } } as Record<Mode, ModeStats>,
  day: { d: -1, n: 0, ok: 0 },
  streak: { last: -1, days: 0 },
  off: NaN, // the bar's offset from UTC, minutes
  soundFailed: false,
};

const t = (key: string) => tr(key, state.lang);
const mode = (): Mode => MODES[state.modeIndex];

// --- Random numbers: our own, seeded with the clock (the built-in one may start the same at every launch) ----------------
let seed = (Date.now() ^ 0x5bd1e995) >>> 0 || 1;
function random(): number {
  seed ^= seed << 13;
  seed >>>= 0;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  seed >>>= 0;
  return seed / 4294967296;
}
const pick = <T,>(list: T[]): T => list[Math.floor(random() * list.length)];

// --- Time: the bar's local day ----------------------------------------------------------------------------------------
export function offsetOf(stamp: unknown): number | null {
  if (typeof stamp !== "string") return null;
  const m = /(Z|([+-])(\d\d):?(\d\d))$/.exec(stamp.trim());
  if (!m) return null;
  return m[1] === "Z" ? 0 : (m[2] === "-" ? -1 : 1) * (Number(m[3]) * 60 + Number(m[4]));
}
function localNow(): number {
  const off = isNaN(state.off) ? -new Date().getTimezoneOffset() : state.off;
  return Date.now() + off * MIN;
}
const today = () => Math.floor(localNow() / 86400000);

// --- Items, levels, scores ---------------------------------------------------------------------------------------------
/** The items open in a mode, in the order of the grid (intervals by size, chords as listed). */
export function openItems(m: Mode): string[] {
  const n = state.all ? OPEN_ORDER[m].length : Math.max(1, Math.min(OPEN_ORDER[m].length, state.stats[m].level));
  const open = OPEN_ORDER[m].slice(0, n);
  return m === "intervals" ? open.sort((a, b) => Number(a) - Number(b)) : CHORD_IDS.filter((c) => open.includes(c));
}
/** Right answers out of the last ones for an item: [right, tries]. */
export function score(m: Mode, item: string): [number, number] {
  const h = state.stats[m].hist[item] || "";
  let r = 0;
  for (const c of h) if (c === "1") r++;
  return [r, h.length];
}
/** The next question: the items missed more often, and the new ones, come more often; never the same twice in a row. */
export function nextQuestion(m: Mode, prev: string | null): Question {
  const items = openItems(m);
  const pool = items.length > 1 && prev ? items.filter((i) => i !== prev) : items;
  const weights = pool.map((i) => {
    const [r, n] = score(m, i);
    const miss = n ? (n - r) / n : 0;
    return 1 + 4 * miss + (n < 3 ? 2 : 0);
  });
  let x = random() * weights.reduce((a, b) => a + b, 0);
  let item = pool[pool.length - 1];
  for (let i = 0; i < pool.length; i++) {
    x -= weights[i];
    if (x < 0) {
      item = pool[i];
      break;
    }
  }
  if (m === "chords") return { mode: m, item, how: "together", root: pick(ROOTS) };
  const how: How = state.howSetting === "mixed" ? pick(["up", "down", "together"] as How[]) : state.howSetting;
  const st = Number(item);
  const root = how === "together" ? pick(ROOTS) : LOW + Math.floor(random() * (HIGH - st - LOW + 1));
  return { mode: m, item, how, root };
}
/** The files that play a question (one after another). */
export function soundsOf(q: Question): string[] {
  if (q.mode === "chords") return [`sounds/c${q.root}_${q.item}.snd`];
  const st = Number(q.item);
  if (q.how === "together") return [`sounds/h${q.root}_${st}.snd`];
  const low = `sounds/n${q.root}.snd`, high = `sounds/n${q.root + st}.snd`;
  return q.how === "up" ? [low, high] : [high, low];
}
/** Records an answer; opens the next item when enough of the last answers were right. Gives the item it opened, or "". */
export function record(m: Mode, item: string, right: boolean): string {
  const s = state.stats[m];
  s.hist[item] = ((s.hist[item] || "") + (right ? "1" : "0")).slice(-HISTORY);
  s.recent = (s.recent + (right ? "1" : "0")).slice(-OPEN_AFTER);
  const d = today();
  if (state.day.d !== d) state.day = { d, n: 0, ok: 0 };
  state.day.n++;
  if (right) state.day.ok++;
  // the goal of the day reached: one more day in a row (or the first)
  if (state.day.n === state.goal) {
    state.streak.days = state.streak.last === d - 1 ? state.streak.days + 1 : state.streak.last === d ? state.streak.days : 1;
    state.streak.last = d;
  }
  if (!state.all && s.level < OPEN_ORDER[m].length && s.recent.length >= OPEN_AFTER) {
    let r = 0;
    for (const c of s.recent) if (c === "1") r++;
    if (r >= OPEN_RIGHT) {
      s.level++;
      s.recent = "";
      return OPEN_ORDER[m][s.level - 1];
    }
  }
  return "";
}
/** Today's count against the goal: "12/20", then "20/20 +3" past the goal (extra practice still counts). */
export function countText(n: number): string {
  return n > state.goal ? `${state.goal}/${state.goal} +${n - state.goal}` : `${n}/${state.goal}`;
}
/** Days in a row: still counting today and yesterday's run; broken after a day without the goal. */
export function streakNow(): number {
  const d = today();
  return state.streak.last >= d - 1 ? state.streak.days : 0;
}

// --- Sound -------------------------------------------------------------------------------------------------------------
let playToken = 0;
let lastPlay = -Infinity; // when the last sound started (a sound lasts under 4 s)
// Timers of notes still to play. A timer leaves the list when it fires: the bar logs an error for clearing one twice.
const timers: ReturnType<typeof setTimeout>[] = [];
function later(fn: () => void, ms: number): void {
  const id = setTimeout(() => {
    const i = timers.indexOf(id);
    if (i >= 0) timers.splice(i, 1);
    fn();
  }, ms);
  timers.push(id);
}
function stopSound(): void {
  playToken++;
  while (timers.length) clearTimeout(timers.pop() as ReturnType<typeof setTimeout>);
}
// One sound request at a time: a fast wheel must not pile up requests (each one takes memory on the bar).
// While one is on its way, only the latest asked waits; the ones in between are dropped (they would be cut anyway).
let audioBusy = false;
let audioSince = 0; // a request with no answer after 3 s is given up (the next one goes)
let audioNext: { path: string; token: number } | null = null;
function sendSound(path: string, token: number): void {
  if (token !== playToken || stopped) return;
  if (audioBusy && Math.abs(Date.now() - audioSince) < 3000) {
    audioNext = { path, token };
    return;
  }
  audioBusy = true;
  const mine = (audioSince = Date.now());
  let call: Promise<unknown>;
  try {
    lastPlay = Date.now();
    call = device.AudioPlay({ application_name: APP, path } as never);
  } catch (e) {
    call = Promise.reject(e);
  }
  Promise.resolve(call)
    .then(
      () => {
        if (state.soundFailed) {
          state.soundFailed = false;
          redraw();
        }
      },
      (e: unknown) => {
        report(e);
        state.soundFailed = true;
        redraw();
      },
    )
    .then(() => {
      if (audioSince !== mine) return; // given up: a newer request owns the queue
      audioBusy = false;
      const n = audioNext;
      audioNext = null;
      if (n) sendSound(n.path, n.token);
    });
}
/** Plays files one after another (each cuts the one before, as the bar plays one sound at a time). */
function playSeq(paths: string[]): void {
  stopSound();
  audioNext = null;
  const token = playToken;
  paths.forEach((p, i) => {
    if (i === 0) sendSound(p, token);
    else later(() => sendSound(p, token), i * GAP_MS);
  });
}

// --- Flow --------------------------------------------------------------------------------------------------------------
let phaseTimer: ReturnType<typeof setTimeout> | undefined;
// OK and START are ignored for a moment after each new screen: a burst of presses must not answer questions unheard.
const HOLD_MS = 500;
let holdUntil = 0;
const hold = () => (holdUntil = Date.now() + HOLD_MS);
function setPhaseTimer(ms: number, fn: () => void): void {
  if (phaseTimer !== undefined) clearTimeout(phaseTimer);
  phaseTimer = setTimeout(() => {
    phaseTimer = undefined;
    if (!stopped) fn();
  }, ms);
}
function clearPhaseTimer(): void {
  if (phaseTimer !== undefined) clearTimeout(phaseTimer);
  phaseTimer = undefined;
}

function ask(): void {
  const m = mode();
  state.q = nextQuestion(m, state.q && state.q.mode === m ? state.q.item : null);
  const items = openItems(m);
  // the cursor stays on the answer it was on, when that one is still there
  const was = state.chosen && items.includes(state.chosen) ? items.indexOf(state.chosen) : Math.floor(items.length / 2);
  state.cursor = Math.max(0, Math.min(items.length - 1, was));
  state.phase = "ask";
  state.asked++;
  hold();
  playSeq(soundsOf(state.q));
  redraw();
}
function answer(): void {
  const q = state.q;
  if (!q) return;
  const items = openItems(q.mode);
  state.chosen = items[state.cursor] || items[0];
  const right = state.chosen === q.item;
  state.run = right ? state.run + 1 : 0;
  const opened = record(q.mode, q.item, right);
  state.newItem = opened; // shown after this answer
  save();
  hold();
  if (right) {
    state.phase = "right";
    playSeq(["sounds/ok.snd"]);
    state.phaseUntil = Date.now() + RIGHT_MS;
    setPhaseTimer(RIGHT_MS, () => (state.newItem ? showNew(state.newItem) : ask()));
  } else {
    state.phase = "wrong";
    state.compare = 1; // the right answer plays now; the wheel then plays the other one
    playSeq(soundsOf(q));
  }
  redraw();
}
/** A newly opened item: its name, and how it sounds (twice). */
function showNew(item: string): void {
  const m = mode();
  state.phase = "new";
  state.newItem = item;
  hold();
  const q: Question = m === "chords" ? { mode: m, item, how: "together", root: ROOTS[0] } : { mode: m, item, how: "up", root: 60 };
  const s = soundsOf(q);
  playSeq(s.length > 1 ? [...s, ...s] : [s[0]]);
  if (s.length === 1) later(() => playSeq(s), 1900);
  state.phaseUntil = Date.now() + NEW_MS;
  setPhaseTimer(NEW_MS, () => {
    state.newItem = "";
    ask();
  });
  redraw();
}
/** After a mistake, the wheel plays the right answer and the chosen one in turn, on the same notes. */
function compare(): void {
  const q = state.q;
  if (!q) return;
  if (state.compare === 0) {
    playSeq(soundsOf(q));
    state.compare = 1;
  } else {
    let other: Question = { ...q, item: state.chosen };
    // the same root when the chosen interval fits, else the nearest that does
    if (q.mode === "intervals" && q.how !== "together") other = { ...other, root: Math.min(q.root, HIGH - Number(state.chosen)) };
    playSeq(soundsOf(other));
    state.compare = 0;
  }
  redraw();
}
function toMenu(): void {
  clearPhaseTimer();
  stopSound();
  state.phase = "menu";
  state.newItem = "";
  redraw();
}

// --- Settings ----------------------------------------------------------------------------------------------------------
function applySettings(v: SettingsValues | null): void {
  if (!v) return;
  if (typeof v.language === "string" && (LANGS as readonly string[]).includes(v.language)) state.lang = v.language as Lang;
  if (v.intervals === "up" || v.intervals === "down" || v.intervals === "together" || v.intervals === "mixed") state.howSetting = v.intervals;
  const g = Number(v.goal);
  if ([10, 20, 30, 50].includes(g)) state.goal = g;
  if (typeof v.all === "boolean") state.all = v.all;
}

// --- Storage -----------------------------------------------------------------------------------------------------------
function save(): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify({ stats: state.stats, day: state.day, streak: state.streak, mode: state.modeIndex }));
  } catch {
    // only today's progress would be lost
  }
}
function restore(): void {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORE_KEY);
    if (raw === null) return;
    const d = JSON.parse(raw) as Record<string, unknown>;
    const int = (x: unknown, lo: number, hi: number, def: number) => (typeof x === "number" && Number.isInteger(x) && x >= lo && x <= hi ? x : def);
    const stats = d.stats as Record<string, ModeStats> | undefined;
    for (const m of MODES) {
      const s = stats && typeof stats === "object" ? stats[m] : undefined;
      if (!s || typeof s !== "object") continue;
      const hist: Record<string, string> = {};
      if (s.hist && typeof s.hist === "object") {
        for (const k of OPEN_ORDER[m]) {
          const h = (s.hist as Record<string, unknown>)[k];
          if (typeof h === "string" && /^[01]*$/.test(h)) hist[k] = h.slice(-HISTORY);
        }
      }
      state.stats[m] = {
        level: int(s.level, 1, OPEN_ORDER[m].length, START_LEVEL[m]),
        hist,
        recent: typeof s.recent === "string" && /^[01]*$/.test(s.recent) ? s.recent.slice(-OPEN_AFTER) : "",
      };
    }
    const day = d.day as { d?: unknown; n?: unknown; ok?: unknown } | undefined;
    if (day && typeof day === "object") {
      const n = int(day.n, 0, 100000, 0);
      state.day = { d: int(day.d, -1, 1e7, -1), n, ok: Math.min(n, int(day.ok, 0, 100000, 0)) };
    }
    const st = d.streak as { last?: unknown; days?: unknown } | undefined;
    if (st && typeof st === "object") state.streak = { last: int(st.last, -1, 1e7, -1), days: int(st.days, 0, 100000, 0) };
    state.modeIndex = int(d.mode, 0, MODES.length - 1, 0);
    save(); // a damaged save is written back clean at once
  } catch {
    // a broken save: start fresh (and write it clean; not when the storage could not be read)
    if (raw !== null) save();
  }
}

// --- Drawing -----------------------------------------------------------------------------------------------------------
type El = Record<string, unknown> & { id: string };
const WHITE = "#FFFFFFFF";
const DIM = "#9A9A9AFF";
const FAINT = "#4A4A4AFF";
const GREEN = "#30D158FF";
const RED = "#FF453AFF";
const MODE_COLOR: Record<Mode, string> = { intervals: "#0A84FFFF", chords: "#BF5AF2FF" };
const B = "back";
const CX = 74; // the back's centre (the status bar takes the right 12 px)

/** About how many pixels a text takes in the bar's fonts: errs on the wide side. */
export function pxWidth(s: string, font: string): number {
  if (font === "tiny") return s.length * 4;
  const k = font === "small" ? 1 : font === "large" ? 1.55 : font === "bold" ? 1.5 : 1.4;
  let w = 0;
  for (const ch of s) {
    if (ch === "M" || ch === "W" || ch === "m" || ch === "w") w += 6.5;
    else if ("iljI.,:;!'|".includes(ch)) w += 2.5;
    else if (ch === " ") w += 3;
    else if (ch >= "A" && ch <= "Z") w += 5.5;
    else if (ch >= "0" && ch <= "9") w += 5;
    else w += 4.5;
  }
  return Math.ceil(w * k);
}
function text(id: string, s: string, font: string, color: string, x: number, y: number, align = "top_left", room = 0, display = "front"): El {
  const e: El = { id, type: "text", text: s || " ", font, color, x, y, align, display };
  if (room > 0 && pxWidth(e.text as string, font) > room) {
    e.width = room;
    e.scroll_rate = 600;
    e.scroll_start_delay = 1500;
    e.scroll_repeat_delay = 2000;
    if (align === "top_mid") e.x = x - Math.floor(room / 2);
    e.align = "top_left";
  }
  return e;
}
const rect = (id: string, x: number, y: number, w: number, h: number, color: string, display = "front"): El => ({
  id, type: "rectangle", x, y, width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)), fill: "solid", fill_colors: [color], border_width: 0, display,
});
const img = (id: string, data: string, x: number, y: number, display = "front"): El => ({ id, type: "xpmbitmap", data, x, y, align: "top_left", display });

// Pictures already made (the heap is small: a few at a time, the oldest dropped first).
const PICS_MAX = 10;
const pics: Record<string, { data: string; w: number }> = {};
const picOrder: string[] = [];
function keepPic(key: string, make: () => { data: string; w: number }): { data: string; w: number } {
  let p = pics[key];
  if (!p) {
    while (picOrder.length >= PICS_MAX) delete pics[picOrder.shift() as string];
    p = pics[key] = make();
    picOrder.push(key);
  }
  return p;
}
const keep = (key: string, make: () => string): string => keepPic(key, () => ({ data: make(), w: 0 })).data;
/** A name in the pixel font (accents kept), centred on x, cut to `room` pixels. Null for an empty one. */
function nameEl(id: string, s: string, color: string, x: number, y: number, room: number, display = B): El | null {
  const p = keepPic(`${color}:${s}:${room}`, () => {
    const grid = pixGrid(s, 1, room);
    return grid.length ? { data: generateXpm2({ palette: { "#": color.slice(0, 7), ".": "none" }, grid }), w: grid[0].length } : { data: "", w: 0 };
  });
  if (!p.w) return null;
  return img(id, p.data, Math.max(0, x - Math.floor(p.w / 2)), y, display);
}
// A note (intervals) and three stacked notes (chords), 12 x 12.
const ICON: Record<Mode, string[]> = {
  intervals: ["......###...", "......#.##..", "......#..##.", "......#...#.", "......#.....", "......#.....", "......#.....", "..#####.....", ".######.....", ".######.....", "..####......", "............"],
  chords: ["..........#.", "..####....#.", ".######...#.", "..####....#.", "..........#.", "..####....#.", ".######...#.", "..####....#.", "..........#.", "..####....#.", ".######..##.", "..####..###."],
};
const icon = (m: Mode, color: string) => keep(`i:${m}:${color}`, () => generateXpm2({ palette: { "#": color.slice(0, 7), ".": "none" }, grid: ICON[m] }));

function frontEls(): El[] {
  const els: El[] = [];
  const m = mode();
  const items = openItems(m);
  if (state.phase === "menu") {
    els.push(img("f_icon", icon(m, MODE_COLOR[m]), 2, 2));
    els.push(text("f_t", t(m), "small", WHITE, 17, 0, "top_left", 55));
    els.push(text("f_s", `${t("level")} ${items.length}  ${Math.min(state.day.d === today() ? state.day.n : 0, state.goal)}/${state.goal}`, "tiny", DIM, 17, 10, "top_left", 55));
    return els;
  }
  if (state.phase === "new") {
    els.push(img("f_icon", icon(m, GREEN), 2, 2));
    els.push(text("f_t", t("new_item"), "small", GREEN, 17, 0, "top_left", 55));
    els.push(text("f_s", shortName(state.newItem, state.lang), "tiny", WHITE, 17, 10, "top_left", 55));
    return els;
  }
  if (state.phase === "right" || state.phase === "wrong") {
    const ok = state.phase === "right";
    els.push(img("f_icon", icon(m, ok ? GREEN : RED), 2, 2));
    els.push(text("f_t", ok ? t("right") : `${t("wrong")} ${shortName(state.q ? state.q.item : "", state.lang)}`, "small", ok ? GREEN : RED, 17, 0, "top_left", 55));
    els.push(text("f_s", countText(state.day.n), "tiny", DIM, 17, 10, "top_left", 55));
    return els;
  }
  // a question: the answer under the wheel, big
  els.push(img("f_icon", icon(m, MODE_COLOR[m]), 2, 2));
  els.push(text("f_t", shortName(items[state.cursor] || "", state.lang), "bold", WHITE, 17, 0, "top_left", 55));
  els.push(text("f_s", state.soundFailed ? t("no_sound") : countText(state.day.n), "tiny", state.soundFailed ? RED : DIM, 17, 10, "top_left", 55));
  return els;
}

/** The grid of answers: 4 columns, up to 3 rows, the cursor framed. */
function gridEls(els: El[], items: string[], cursor: number, mark: (i: number) => string): void {
  const cols = 4, cw = 36, ch = 13, x0 = 2, y0 = 12;
  items.forEach((it, i) => {
    const x = x0 + (i % cols) * cw, y = y0 + Math.floor(i / cols) * ch;
    els.push(text(`b_g${i}`, shortName(it, state.lang), "small", mark(i), x + cw / 2, y + 2, "top_mid", cw - 2, B));
  });
  if (cursor >= 0 && cursor < items.length) {
    const x = x0 + (cursor % cols) * cw, y = y0 + Math.floor(cursor / cols) * ch;
    // four thin sides, apart from each other and from the text
    els.push(rect("b_c1", x, y, cw - 1, 1, WHITE, B));
    els.push(rect("b_c2", x, y + ch - 1, cw - 1, 1, WHITE, B));
    els.push(rect("b_c3", x, y + 1, 1, ch - 2, WHITE, B));
    els.push(rect("b_c4", x + cw - 2, y + 1, 1, ch - 2, WHITE, B));
  }
}
/** A label for the menu's narrow columns (12 px for the intervals): two characters at most there. */
export function menuLabel(item: string, cw: number): string {
  const s = shortName(item, state.lang);
  if (pxWidth(s, "tiny") <= cw - 1) return s;
  if (item === "6") return "Tr";
  if (item === "12") return "8";
  return s.slice(0, 2);
}
const howWord = (q: Question | null) => (q && q.mode === "intervals" ? t(q.how) : "");
const pushN = (els: El[], e: El | null) => {
  if (e) els.push(e);
};

function backEls(): El[] {
  const els: El[] = [];
  const m = mode();
  const items = openItems(m);
  if (state.phase === "menu") {
    els.push(img("b_icon", icon(m, WHITE), 2, 2, B));
    els.push(text("b_t", t(m), "bold", WHITE, 18, 0, "top_left", 90, B));
    const total = OPEN_ORDER[m].length;
    els.push(text("b_lv", items.length >= total ? t("all_open") : `${t("level")} ${items.length}/${total}`, "tiny", DIM, 146, 3, "top_right", 0, B));
    // one column per open item: its score over the last answers
    const n = OPEN_ORDER[m].length;
    const cw = Math.floor(144 / n);
    const list = m === "intervals" ? [...OPEN_ORDER[m]].sort((a, b) => Number(a) - Number(b)) : [...CHORD_IDS];
    list.forEach((it, i) => {
      const x = 2 + i * cw;
      const open = items.includes(it);
      const [r, tries] = score(m, it);
      const h = tries ? Math.max(1, Math.round((r / tries) * 24)) : 0;
      if (open && h > 0) els.push(rect(`b_s${i}`, x + 1, 44 - h, cw - 3, h, r / tries >= 0.8 ? WHITE : DIM, B));
      if (open && h < 24) els.push(rect(`b_z${i}`, x + 1, 20, cw - 3, 24 - h, "#222222FF", B));
      els.push(text(`b_l${i}`, menuLabel(it, cw), "tiny", open ? WHITE : FAINT, x + Math.floor(cw / 2), 46, "top_mid", cw, B));
    });
    const d = state.day.d === today() ? state.day : { n: 0, ok: 0 };
    const k = streakNow();
    els.push(text("b_d", `${t("today")} ${countText(d.n)}${d.n ? `  ${Math.round((d.ok * 100) / d.n)}%` : ""}${k ? `   ${k} ${t(k === 1 ? "streak1" : "streak")}` : ""}`, "tiny", d.n >= state.goal ? GREEN : DIM, 2, 58, "top_left", 144, B));
    els.push(text("b_h", t("menu_hint"), "tiny", FAINT, 2, 70, "top_left", 144, B));
    return els;
  }
  if (state.phase === "new") {
    els.push(text("b_t", t("new_item"), "bold", WHITE, CX, 8, "top_mid", 144, B));
    pushN(els, nameEl("b_n", longName(state.newItem, state.lang), WHITE, CX, 30, 144));
    els.push(text("b_s", shortName(state.newItem, state.lang), "large", DIM, CX, 46, "top_mid", 144, B));
    return els;
  }
  const q = state.q;
  if (state.phase === "right" && q) {
    els.push(text("b_t", t("right"), "bold", WHITE, CX, 10, "top_mid", 144, B));
    pushN(els, nameEl("b_n", longName(q.item, state.lang), WHITE, CX, 30, 144));
    if (state.day.n === state.goal) els.push(text("b_g", t("goal_done"), "small", WHITE, CX, 48, "top_mid", 144, B));
    else if (state.run >= 3) els.push(text("b_g", `${state.run} ${t("in_row")}`, "small", GREEN, CX, 48, "top_mid", 144, B));
    els.push(text("b_d", countText(state.day.n), "tiny", DIM, CX, 66, "top_mid", 144, B));
    return els;
  }
  if (state.phase === "wrong" && q) {
    els.push(text("b_t", t("wrong"), "small", DIM, 2, 0, "top_left", 144, B));
    pushN(els, nameEl("b_n", longName(q.item, state.lang), WHITE, CX, 10, 144));
    els.push(text("b_y", t("yours"), "small", DIM, 2, 26, "top_left", 144, B));
    pushN(els, nameEl("b_c", longName(state.chosen, state.lang), DIM, CX, 36, 144));
    // which one plays: the right answer or yours
    els.push(text("b_p", `> ${t(state.compare === 1 ? "playing_right" : "yours")}`, "tiny", WHITE, 2, 52, "top_left", 144, B));
    els.push(text("b_h", t("wrong_hint"), "tiny", FAINT, 2, 70, "top_left", 144, B));
    return els;
  }
  // a question
  els.push(text("b_t", `${t(m)} ${howWord(q)}`, "small", WHITE, 2, 0, "top_left", 110, B));
  els.push(text("b_q", countText(state.day.n), "tiny", DIM, 146, 2, "top_right", 0, B));
  gridEls(els, items, state.cursor, () => WHITE);
  pushN(els, nameEl("b_n", longName(items[state.cursor] || "", state.lang), WHITE, CX, 52, 144));
  els.push(text("b_h", state.soundFailed ? t("no_sound") : t("ask_hint"), "tiny", state.soundFailed ? RED : FAINT, 2, 70, "top_left", 144, B));
  return els;
}

// --- Display loop: only what changed, one request at a time -------------------------------------------------------------
// What the screen shows now, element by element (the objects themselves: no copies of the pictures' data).
const shown: Record<string, El> = {};
function same(a: El, b: El): boolean {
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  for (const k of ka) if (a[k] !== b[k]) return false;
  return true;
}
let drawing = false;
let again = false;
let stopped = false;
let ready = false;

function report(e: unknown): void {
  console.error(String((e as { message?: string })?.message ?? e));
}
async function flush(): Promise<void> {
  if (drawing) {
    again = true;
    return;
  }
  drawing = true;
  try {
    do {
      again = false;
      const els = [...frontEls(), ...backEls()];
      const ids: Record<string, true> = {};
      const changed: El[] = [];
      for (const e of els) {
        ids[e.id] = true;
        const was = shown[e.id];
        if (!was || !same(was, e)) changed.push(e);
      }
      const gone = Object.keys(shown).filter((id) => !ids[id]);
      for (const e of changed) if (shown[e.id] && shown[e.id].type !== e.type) gone.push(e.id);
      if (gone.length) {
        await device.DisplayClear({ application_name: APP, element_ids: gone } as never);
        for (const id of gone) delete shown[id];
      }
      if (stopped) return;
      if (changed.length) {
        await device.DisplayDraw({ application_name: APP, priority: 50, elements: changed as never });
        for (const e of changed) shown[e.id] = e;
      }
    } while (again && !stopped);
  } catch (e) {
    report(e);
    for (const k in shown) delete shown[k];
  } finally {
    drawing = false;
  }
}
const redraw = () => {
  if (!stopped && ready) void flush();
};

async function checkTime(): Promise<void> {
  try {
    const a = (await device.TimeGet()) as { timestamp?: unknown };
    const off = offsetOf(a && a.timestamp);
    if (off !== null && Math.abs(off) <= 14 * 60) state.off = off;
  } catch (e) {
    report(e);
  }
}

export function main(): void {
  restore();
  let timeTimer: ReturnType<typeof setInterval> | undefined;
  let dayTimer: ReturnType<typeof setInterval> | undefined;
  let unbind: (() => void) | undefined;
  const quit = () => {
    stopped = true;
    clearPhaseTimer();
    stopSound();
    if (timeTimer !== undefined) clearInterval(timeTimer);
    if (dayTimer !== undefined) clearInterval(dayTimer);
    timeTimer = dayTimer = undefined;
    if (unbind) unbind();
    unbind = undefined;
    save();
    try {
      // stop a sound still playing (the bar logs a warning for stopping when nothing plays)
      if (Math.abs(Date.now() - lastPlay) < 4000) device.AudioStop().catch(() => undefined);
      device.DisplayClear({ application_name: APP }).catch(report);
    } catch (e) {
      report(e);
    }
  };
  const onInput = (event: unknown) => {
    if (!ready) return;
    const ev = (event && typeof event === "object" ? event : {}) as { key?: unknown; action?: unknown; delta?: unknown };
    const key = typeof ev.key === "string" ? ev.key : "";
    if (key !== "encoder" && ev.action !== "short") return;
    const d = typeof ev.delta === "number" && Number.isFinite(ev.delta) && ev.delta !== 0 ? ev.delta : ev.action === "counterclockwise" ? -1 : 1;
    const step = key === "encoder" ? (d > 0 ? 1 : -1) : 0;
    // (a clock set back leaves holdUntil far ahead: that one is not a hold)
    const wait = holdUntil - Date.now();
    if ((key === "ok" || key === "start") && state.phase !== "menu" && wait > 0 && wait <= HOLD_MS) return;
    if (state.phase === "menu") {
      if (key === "back") return quit();
      if (key === "start" || key === "ok") {
        state.asked = 0;
        state.q = null;
        return ask();
      }
      if (step) {
        state.modeIndex = (state.modeIndex + step + MODES.length) % MODES.length;
        state.chosen = "";
        state.cursor = 0;
        save();
      }
    } else if (state.phase === "ask") {
      if (key === "back") return toMenu();
      if (key === "start") playSeq(soundsOf(state.q as Question));
      else if (key === "ok") return answer();
      else if (step) {
        const n = openItems(mode()).length;
        state.cursor = (state.cursor + step + n) % n;
      }
    } else if (state.phase === "wrong") {
      if (key === "back") return toMenu();
      if (step) return compare();
      if (key === "ok" || key === "start") {
        if (state.newItem) return showNew(state.newItem);
        return ask();
      }
    } else if (state.phase === "right" || state.phase === "new") {
      if (key === "back") return toMenu();
      // OK or START: on without waiting
      if (key === "ok" || key === "start") {
        clearPhaseTimer();
        if (state.phase === "new") {
          state.newItem = "";
          return ask();
        }
        const opened = state.newItem;
        return opened ? showNew(opened) : ask();
      }
    }
    redraw();
  };
  unbind = listen("input", onInput);
  timeTimer = setInterval(() => void checkTime(), TIME_CHECK_MS);
  // the day changes at midnight: the menu shows the new day's count
  dayTimer = setInterval(() => {
    if (state.phase === "menu") redraw();
  }, MIN);
  Promise.all([loadValues().catch(() => null), checkTime()])
    .then(([v]) => {
      applySettings(v as SettingsValues | null);
      ready = true;
      redraw();
    })
    .catch(report);
}

main();
