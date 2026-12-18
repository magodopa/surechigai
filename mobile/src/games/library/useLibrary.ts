import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../../api";
import type { AwayReport, FacilityId, LibraryState, MetNotice, ToolId, Volume } from "./types";

const POLL_MS = 1_000;

/** 画面からできる操作。どれも、終わると新しい状態が画面に反映される。失敗したら error が出て false を返す。前の操作の返事待ちなら、何もせず false を返す */
export interface LibraryActions {
  /** count 回分のタップを送り、出た掘り出し物を返す */
  tap: (count: number) => Promise<Volume[]>;
  buyTool: (id: ToolId) => Promise<boolean>;
  buyFacility: (id: FacilityId) => Promise<boolean>;
  shelve: (volume: Volume) => Promise<boolean>;
  give: (volume: Volume, helperId: string) => Promise<boolean>;
  nextLibrary: () => Promise<boolean>;
}

const mergeNotices = (notices: MetNotice[]): MetNotice[] =>
  notices.length < 2
    ? notices
    : [
        {
          people: notices.flatMap((n) => n.people),
          per_sec_before: notices[0].per_sec_before,
          per_sec: notices[notices.length - 1].per_sec,
        },
      ];

/**
 * ゲームの状態と操作。見た目には関わらない。
 * - state は読み込み中は undefined
 * - away はおかえり画面に出す内容。閉じたら closeAway を呼ぶ
 * - met はゲーム中にすれちがった人の知らせ。出し終えたら closeMet を呼ぶ。出ている間に届いた分は1つにまとめる
 * - error は画面に出せる日本語の文
 */
export function useLibrary() {
  const [state, setState] = useState<LibraryState>();
  const [away, setAway] = useState<AwayReport | null>(null);
  const [met, setMet] = useState<MetNotice[]>([]);
  const [error, setError] = useState<string>();

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const fail = (e: unknown) => alive && setError(String(e));
    // 前の読み直しが終わってから次を頼む。遅い端末でたまらないようにするため
    const poll = async () => {
      try {
        const update = await api.libraryState();
        if (!alive) return;
        setState(update.state);
        setError(undefined);
        const notice = update.met;
        if (notice) setMet((waiting) => [...waiting, notice]);
      } catch (e) {
        fail(e);
      }
      if (alive) timer = setTimeout(poll, POLL_MS);
    };
    api.libraryOpen().then((opened) => {
      if (!alive) return;
      setState(opened.state);
      setAway(opened.away);
      timer = setTimeout(poll, POLL_MS);
    }, fail);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, []);

  const actions = useMemo<LibraryActions>(() => {
    // 返事を待っている間の連打は捨てる。二重に買ったり、書庫を1つ飛ばしたりしないようにするため
    let busy = false;
    const apply = async (send: () => Promise<LibraryState>) => {
      if (busy) return false;
      busy = true;
      try {
        setState(await send());
        return true;
      } catch (e) {
        setError(String(e));
        return false;
      } finally {
        busy = false;
      }
    };
    return {
      tap: async (count) => {
        try {
          const tapped = await api.libraryTap(count);
          setState(tapped.state);
          return tapped.finds;
        } catch (e) {
          setError(String(e));
          return [];
        }
      },
      buyTool: (id) => apply(() => api.libraryBuyTool(id)),
      buyFacility: (id) => apply(() => api.libraryBuyFacility(id)),
      shelve: (volume) => apply(() => api.libraryShelve(volume)),
      give: (volume, helperId) => apply(() => api.libraryGive(volume, helperId)),
      nextLibrary: () => apply(api.libraryNext),
    };
  }, []);

  const closeAway = useCallback(() => setAway(null), []);
  const closeMet = useCallback(() => setMet((waiting) => mergeNotices(waiting.slice(1))), []);

  return { state, away, met: met[0], error, actions, closeAway, closeMet };
}
