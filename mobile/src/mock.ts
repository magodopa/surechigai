// Tauri なしでブラウザから画面を確かめるための偽物。core.ts と同じ関数を同じ形で出す
import type { Delivery, HistoryItem, Profile, StartupError, Status } from "./core";

const PEOPLE: Pick<HistoryItem, "name" | "message">[] = [
  { name: "たろう", message: "よろしく！" },
  { name: "はなこ", message: "カフェ巡りが好きです" },
  { name: "Alex", message: "Hello from Tokyo" },
  { name: "", message: "" },
  { name: "とても長い名前のひとがここにいますよ", message: "あ".repeat(140) },
];

const now = () => Math.floor(Date.now() / 1000);
const randomId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("");

const ids = PEOPLE.map(randomId);
let profile: Profile = { name: "", message: "" };
const history = new Map<string, HistoryItem>(
  PEOPLE.slice(0, 3).map((p, i) => [ids[i], { id: ids[i], ...p, last_seen_secs: now() - (i + 1) * 3600 * 7, count: i + 1 }]),
);

const DELIVERED: [person: number, ingredient: string][] = [
  [0, "coffee_bean"],
  [1, "milk"],
  [2, "bread"],
  [0, "strawberry"],
  [3, "sugar"],
  [4, "honey"],
  [1, "egg"],
  [2, "tea_leaf"],
];
const deliveries: Delivery[] = DELIVERED.map(([p, ingredient], i) => ({
  id: i + 1,
  from_id: ids[p],
  from_name: PEOPLE[p].name,
  ingredient,
  received_at_secs: now() - (DELIVERED.length - i) * 3600,
}));
let game: string | null = null;

// 使われ始めたら、20秒ごとに誰かとすれ違ったことにする。6時間以内の再会は回数を増やさない(core と同じ)
let timer: ReturnType<typeof setInterval> | undefined;
const startPassingBy = () => {
  timer ??= setInterval(() => {
    const i = Math.floor(Math.random() * PEOPLE.length);
    const prev = history.get(ids[i]);
    const isNew = !prev || now() - prev.last_seen_secs >= 6 * 3600;
    history.set(ids[i], { id: ids[i], ...PEOPLE[i], last_seen_secs: now(), count: (prev?.count ?? 0) + (isNew ? 1 : 0) });
  }, 20_000);
};

let enabled = true;

export const getStartupError = async (): Promise<StartupError | null> => null;
export const regenerateKey = async (): Promise<void> => {};
export const getStatus = async (): Promise<Status> => ({ enabled, reason: null });
export const getProfile = async (): Promise<Profile> => ({ ...profile });
export const getHistory = async (): Promise<HistoryItem[]> => {
  startPassingBy();
  return [...history.values()].sort((a, b) => b.last_seen_secs - a.last_seen_secs);
};
export const saveProfile = async (name: string, message: string): Promise<void> => {
  if ([...name].length > 40) throw "名前は40文字までにしてください";
  if ([...message].length > 140) throw "ひとことは140文字までにしてください";
  profile = { name, message };
};
export const getDeliveries = async (): Promise<Delivery[]> => [...deliveries];
export const loadGame = async (): Promise<string | null> => game;
export const saveGame = async (json: string): Promise<void> => {
  game = json;
};
export const setEnabled = async (on: boolean): Promise<Status> => {
  if (on && profile.name.trim() === "") throw "名前を入れてから ON にしてください";
  enabled = on;
  return { enabled, reason: null };
};
