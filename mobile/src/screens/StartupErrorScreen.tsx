import { useState } from "react";
import type { StartupError } from "../api";

interface Props {
  error: StartupError;
  /** 署名鍵を作り直す。失敗したら画面に出せる日本語の文を返す */
  onRegenerateKey: () => Promise<string | undefined>;
}

/** 起動時に core を開けなかったときの画面。鍵が読めないだけなら、作り直せるようにする */
export function StartupErrorScreen({ error, onRegenerateKey }: Props) {
  const [confirming, setConfirming] = useState(false);
  const [resetError, setResetError] = useState<string>();

  return (
    <div className="app app--message">
      <p className="bubble">{error.message}</p>
      {error.key_unreadable &&
        (confirming ? (
          <>
            <p className="bubble">
              鍵を作り直すと、これまですれ違った相手からは別の人として扱われます。プロフィールと履歴は残ります。
            </p>
            <div className="button-row">
              <button className="px-button px-button--primary" onClick={async () => setResetError(await onRegenerateKey())}>
                作り直す
              </button>
              <button className="px-button" onClick={() => setConfirming(false)}>
                やめる
              </button>
            </div>
          </>
        ) : (
          <button className="px-button" onClick={() => setConfirming(true)}>
            鍵を作り直す
          </button>
        ))}
      {resetError && <p className="status">{resetError}</p>}
    </div>
  );
}
