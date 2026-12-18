import { useEffect, useState } from "react";
import "./App.css";
import {
  getHistory,
  getProfile,
  getStartupError,
  saveProfile,
  type HistoryItem,
} from "./core";

const formatTime = (secs: number) =>
  new Date(secs * 1000).toLocaleTimeString("ja-JP", {
    hour: "2-digit",
    minute: "2-digit",
  });

export default function App() {
  const [startupError, setStartupError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [saveError, setSaveError] = useState("");
  const [history, setHistory] = useState<HistoryItem[]>([]);
  // 保存済みのプロフィールを読み終えるまで入力させない(読み込みが入力を上書きしないように)
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    getStartupError().then(setStartupError);
    getProfile()
      .then((p) => {
        setName(p.name);
        setMessage(p.message);
        setLoaded(true);
      }, () => {}); // 起動時のエラーは上部に出すので、ここでは無視する
    getHistory().then(setHistory, () => {});
  }, []);

  // 入力欄から離れたときに保存する
  const save = () =>
    saveProfile(name, message).then(
      () => setSaveError(""),
      (e) => setSaveError(String(e)),
    );

  return (
    <main>
      <h1>すれ違い</h1>
      {startupError && <p className="error">{startupError}</p>}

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
