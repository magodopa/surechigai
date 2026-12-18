import { useEffect, useState } from "react";
import "./App.css";
import {
  getHistory,
  getProfile,
  getStartupError,
  getStatus,
  regenerateKey,
  saveProfile,
  setEnabled,
  type HistoryItem,
  type StartupError,
  type Status,
} from "./core";

const formatTime = (secs: number) =>
  new Date(secs * 1000).toLocaleTimeString("ja-JP", {
    hour: "2-digit",
    minute: "2-digit",
  });

export default function App() {
  const [startupError, setStartupError] = useState<StartupError | null>(null);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [resetError, setResetError] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [saveError, setSaveError] = useState("");
  const [history, setHistory] = useState<HistoryItem[]>([]);
  // 保存済みのプロフィールを読み終えるまで入力させない(読み込みが入力を上書きしないように)
  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);
  const [toggleError, setToggleError] = useState("");

  useEffect(() => {
    getStartupError().then(setStartupError);
    getProfile()
      .then((p) => {
        setName(p.name);
        setMessage(p.message);
        setLoaded(true);
      }, () => {}); // 起動時のエラーは上部に出すので、ここでは無視する
    getHistory().then(setHistory, () => {});
    getStatus().then(setStatus, () => {});
  }, []);

  const toggle = (on: boolean) =>
    setEnabled(on).then(
      (s) => {
        setStatus(s);
        setToggleError("");
      },
      (e) => setToggleError(String(e)),
    );

  // 入力欄から離れたときに保存する
  const save = () =>
    saveProfile(name, message).then(
      () => setSaveError(""),
      (e) => setSaveError(String(e)),
    );

  // 作り直したあとは全部読み込み直す
  const resetKey = () =>
    regenerateKey().then(
      () => location.reload(),
      (e) => setResetError(String(e)),
    );

  return (
    <main>
      <h1>すれ違い</h1>
      {startupError && <p className="error">{startupError.message}</p>}
      {startupError?.key_unreadable &&
        (confirmingReset ? (
          <>
            <p className="error">
              鍵を作り直すと、これまですれ違った相手からは別の人として扱われます。プロフィールと履歴は残ります。
            </p>
            <div className="row">
              <button onClick={resetKey}>作り直す</button>
              <button onClick={() => setConfirmingReset(false)}>やめる</button>
            </div>
          </>
        ) : (
          <button onClick={() => setConfirmingReset(true)}>鍵を作り直す</button>
        ))}
      {resetError && <p className="error">{resetError}</p>}

      <h2>プロフィール</h2>
      <input
        placeholder="名前"
        disabled={!loaded}
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={save}
      />
      <input
        placeholder="ひとこと"
        disabled={!loaded}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        onBlur={save}
      />
      {saveError && <p className="error">{saveError}</p>}
      <label className="row">
        すれ違い通信
        <input
          type="checkbox"
          // 名前が空でもOFFにはできるようにする(ONのまま閉じ込められないように)
          disabled={!loaded || !status || (!status.enabled && name.trim() === "")}
          checked={status?.enabled ?? false}
          onChange={(e) => toggle(e.target.checked)}
        />
      </label>
      {status?.reason && <p className="sub">{status.reason}</p>}
      {toggleError && <p className="error">{toggleError}</p>}

      <h2>すれ違った人</h2>
      {history.length === 0 && <p className="sub">まだ誰ともすれ違っていない</p>}
      <ul>
        {history.map((h) => (
          <li key={h.id}>
            <div className="row">
              <strong>{h.name || "(名前なし)"}</strong>
              <span className="sub">
                {h.count}回 {formatTime(h.last_seen_secs)}
              </span>
            </div>
            {h.message && <div className="sub">{h.message}</div>}
          </li>
        ))}
      </ul>
    </main>
  );
}
