import "./OnboardingScreen.css";
import { useState } from "react";
import { MAX_MESSAGE_CHARS, MAX_NAME_CHARS, type Profile } from "../api";
import { avatarFromKey, randomAvatar, type AvatarSettings } from "../avatar/settings";
import { charCount } from "../format";
import { Avatar } from "../pixel/Avatar";
import { AvatarMakerScreen } from "./AvatarMakerScreen";

interface Props {
  /** すでに入っている名前とひとこと(途中までやった人は続きから) */
  initial: Profile;
  /** 最後に保存する。失敗したら画面に出せる日本語の文を返す */
  onFinish: (profile: Profile, avatar: AvatarSettings) => Promise<string | undefined>;
}

type Step = "welcome" | "name" | "message" | "gender" | "avatar";
/** 上に出す進み具合。性別はアバターの最初の一歩として数える */
const DOTS: { label: string; steps: Step[] }[] = [
  { label: "なまえ", steps: ["name"] },
  { label: "ひとこと", steps: ["message"] },
  { label: "アバター", steps: ["gender", "avatar"] },
];
const GENDERS = ["おとこ", "おんな", "えらばない"];
/** 影の形だけに使う。ふつうの背丈とショートの髪 */
const SHADOW: AvatarSettings = { ...avatarFromKey("onboard"), height: 3, build: 3, hair: 1, glasses: 0, headwear: 0 };

/**
 * はじめて開いたときの設定。なまえ → ひとこと → アバター の順に1問ずつ聞いて、最後にまとめて保存する
 */
export function OnboardingScreen({ initial, onFinish }: Props) {
  const [step, setStep] = useState<Step>("welcome");
  const [name, setName] = useState(initial.name);
  const [message, setMessage] = useState(initial.message);
  const [avatar, setAvatar] = useState<AvatarSettings>();
  const [error, setError] = useState<string>();
  const nameLen = charCount(name.trim());
  const messageLen = charCount(message);

  if (step === "avatar" && avatar) {
    return (
      <AvatarMakerScreen
        initial={avatar}
        cancelLabel="もどる"
        onCancel={() => setStep("gender")}
        onSave={async (a) => {
          setAvatar(a);
          const failed = await onFinish({ name: name.trim(), message }, a);
          if (failed) {
            setError(failed);
            setStep("name");
          }
        }}
      />
    );
  }

  return (
    <section className="onboard" aria-label="はじめの設定">
      {step !== "welcome" && (
        <ol className="onboard__dots" aria-label="すすみ具合">
          {DOTS.map((d) => (
            <li key={d.label} className={d.steps.includes(step) ? "is-current" : ""}>
              {d.label}
            </li>
          ))}
        </ol>
      )}

      <div className="onboard__stage" aria-hidden>
        {step === "welcome" ? (
          ["onboard-a", "onboard-b", "onboard-c"].map((k) => <Avatar key={k} publicKey={k} scale={3} bob />)
        ) : (
          // アバターを作るまでは、まだ姿のない影にしておく
          <div className={avatar ? "" : "onboard__shadow"}>
            <Avatar settings={avatar ?? SHADOW} scale={3} bob />
          </div>
        )}
      </div>

      <div className="onboard__card">
        {step === "welcome" && (
          <>
            <h1>「すれ違い」へようこそ</h1>
            <p>すれちがった人と、自分のカードを交換するアプリです。まずは、あなたのカードをつくりましょう。</p>
            <div className="onboard__actions">
              <button className="px-button px-button--primary" onClick={() => setStep("name")}>
                はじめる
              </button>
            </div>
          </>
        )}

        {step === "name" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setStep("message");
            }}
          >
            <h1>なまえを教えてください</h1>
            <label>
              <span className="field-label">
                なまえ
                <span className={nameLen > MAX_NAME_CHARS ? "over" : ""}>
                  {nameLen}/{MAX_NAME_CHARS}
                </span>
              </span>
              <input
                autoFocus
                value={name}
                onChange={(e) => (setName(e.target.value), setError(undefined))}
                placeholder="ニックネーム"
              />
            </label>
            <p className="onboard__hint">すれちがった人に表示されます。あとから「じぶん」で変えられます。</p>
            {error && (
              <p className="onboard__error" role="alert">
                {error}
              </p>
            )}
            <div className="onboard__actions">
              <button type="button" className="px-button" onClick={() => setStep("welcome")}>
                もどる
              </button>
              <button className="px-button px-button--primary" disabled={nameLen === 0 || nameLen > MAX_NAME_CHARS}>
                つぎへ
              </button>
            </div>
          </form>
        )}

        {step === "message" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setStep("gender");
            }}
          >
            <h1>ひとことをどうぞ</h1>
            <label>
              <span className="field-label">
                ひとこと
                <span className={messageLen > MAX_MESSAGE_CHARS ? "over" : ""}>
                  {messageLen}/{MAX_MESSAGE_CHARS}
                </span>
              </span>
              <textarea
                autoFocus
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="すれちがった人へのあいさつ"
              />
            </label>
            <div className="onboard__actions">
              <button type="button" className="px-button" onClick={() => setStep("name")}>
                もどる
              </button>
              {message === "" ? (
                <button className="px-button">あとで</button>
              ) : (
                <button className="px-button px-button--primary" disabled={messageLen > MAX_MESSAGE_CHARS}>
                  つぎへ
                </button>
              )}
            </div>
          </form>
        )}

        {step === "gender" && (
          <>
            <h1>アバターをつくりましょう</h1>
            <p className="onboard__hint">選んだものに合う見た目から始まります。どのパーツも、あとから自由に選べます。</p>
            <div className="onboard__choices">
              {GENDERS.map((g, i) => (
                <button
                  key={g}
                  className="px-button"
                  onClick={() => {
                    setAvatar(randomAvatar(Math.random, i));
                    setStep("avatar");
                  }}
                >
                  {g}
                </button>
              ))}
            </div>
            <div className="onboard__actions">
              <button className="px-button" onClick={() => setStep("message")}>
                もどる
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
