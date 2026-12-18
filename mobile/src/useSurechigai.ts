import { useCallback, useEffect, useRef, useState } from "react";
import { api, type HistoryItem, type Profile, type StartupError, type Status } from "./api";

/** 履歴と通信の状態を読み直す間隔。すれ違いのイベントが core から届くようになったら、それに置き換える */
const POLL_MS = 5_000;

/** ゲートで最後に出迎えた時刻(UNIX 秒)。これより後にすれ違った人が「まだ出迎えていない人」になる */
const WELCOMED_AT_KEY = "surechigai.welcomedAt";
const readWelcomedAt = () => Number(localStorage.getItem(WELCOMED_AT_KEY) ?? 0);

/**
 * 画面が使う状態と操作をまとめたもの。見た目には関わらない。
 * - profile と history は読み込み中は undefined
 * - status はすれ違い通信の ON/OFF。読み込み中は undefined
 * - arrivals はゲートでまだ出迎えていない人。すれ違った順に並ぶ
 */
export function useSurechigai() {
  const [startupError, setStartupError] = useState<StartupError | null>(null);
  const [status, setStatus] = useState<Status>();
  const [profile, setProfile] = useState<Profile>();
  const [history, setHistory] = useState<HistoryItem[]>();
  const [welcomedAt, setWelcomedAt] = useState(readWelcomedAt);
  /** ON/OFF の操作の前後で増える。それをまたいだ status の読み込みは捨てる */
  const statusEpoch = useRef(0);

  useEffect(() => {
    let alive = true;
    api.getStartupError().then((e) => alive && setStartupError(e));
    api.getProfile().then(
      (p) => alive && setProfile(p),
      () => alive && setProfile({ name: "", message: "" }), // 起動時のエラーは startupError で出す
    );
    // 通信の状態は、Bluetooth を切ったときや通知から止めたときに変わる。履歴と同じ間隔で読み直す
    const load = () => {
      const epoch = statusEpoch.current;
      // ON/OFF の操作をまたいだ読み込みは、古い結果なので捨てる
      api.getStatus().then((st) => alive && epoch === statusEpoch.current && setStatus(st), () => {});
      api.getHistory().then((h) => alive && setHistory(h), () => {});
    };
    load();
    const timer = setInterval(load, POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  /** 失敗したら、画面に出せる日本語の文を返す。成功したら undefined */
  const saveProfile = useCallback(async (next: Profile): Promise<string | undefined> => {
    try {
      await api.saveProfile(next.name, next.message);
      setProfile(next);
    } catch (e) {
      return String(e);
    }
  }, []);

  /** すれ違い通信を切りかえる。失敗したら、画面に出せる日本語の文を返す */
  const setEnabled = useCallback(async (on: boolean): Promise<string | undefined> => {
    statusEpoch.current++;
    try {
      setStatus(await api.setEnabled(on));
    } catch (e) {
      return String(e);
    } finally {
      statusEpoch.current++;
    }
  }, []);

  /** 署名鍵を作り直して、全部読み込み直す。失敗したら、画面に出せる日本語の文を返す */
  const regenerateKey = useCallback(async (): Promise<string | undefined> => {
    try {
      await api.regenerateKey();
      location.reload();
    } catch (e) {
      return String(e);
    }
  }, []);

  /** まだ出迎えていない人を全員出迎え済みにする */
  const welcomeAll = useCallback(() => {
    const now = Math.floor(Date.now() / 1000);
    localStorage.setItem(WELCOMED_AT_KEY, String(now));
    setWelcomedAt(now);
  }, []);

  // 6時間以内の再会は core が回数を増やさないので、回数が同じでも時刻だけ進むことがある。
  // ここでは時刻で判断し、再会でも出迎える
  const arrivals = (history ?? []).filter((h) => h.last_seen_secs > welcomedAt).sort((a, b) => a.last_seen_secs - b.last_seen_secs);

  return { startupError, profile, history, arrivals, status, saveProfile, setEnabled, regenerateKey, welcomeAll };
}
