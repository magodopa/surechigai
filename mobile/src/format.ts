const pad = (n: number) => String(n).padStart(2, "0");

export const isSameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export const isToday = (secs: number) => isSameDay(new Date(secs * 1000), new Date());

/** 「12/17(水)」 */
export function shortDate(d = new Date()): string {
  return `${d.getMonth() + 1}/${d.getDate()}(${"日月火水木金土"[d.getDay()]})`;
}

/** 一覧に出す時刻。1時間以内は「◯分前」、今日なら時刻、昨日、それより前は日付 */
export function seenAt(secs: number, now = new Date()): string {
  const d = new Date(secs * 1000);
  const minutes = Math.floor((now.getTime() - d.getTime()) / 60000);
  if (minutes < 1) return "たった今";
  if (minutes < 60) return `${minutes}分前`;
  const time = `${d.getHours()}:${pad(d.getMinutes())}`;
  if (isSameDay(d, now)) return time;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (isSameDay(d, yesterday)) return `昨日 ${time}`;
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

/** 文字数。Rust の chars() と同じく、絵文字などのサロゲートペアを1文字として数える */
export const charCount = (s: string) => [...s].length;

export const displayName = (name: string) => name.trim() || "ななしさん";
