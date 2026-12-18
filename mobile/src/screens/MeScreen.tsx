import { useState } from "react";
import { MAX_MESSAGE_CHARS, MAX_NAME_CHARS, type Profile } from "../api";
import { charCount } from "../format";
import type { AvatarSettings } from "../avatar/settings";
import { Avatar } from "../pixel/Avatar";

interface Props {
  profile: Profile;
  avatar: AvatarSettings;
  onEditAvatar: () => void;
  /** 失敗したら画面に出せる日本語の文を返す */
  onSave: (p: Profile) => Promise<string | undefined>;
}

export function MeScreen({ profile, avatar, onEditAvatar, onSave }: Props) {
  const [name, setName] = useState(profile.name);
  const [message, setMessage] = useState(profile.message);
  const [status, setStatus] = useState<string>();
  const nameLen = charCount(name);
  const messageLen = charCount(message);
  const tooLong = nameLen > MAX_NAME_CHARS || messageLen > MAX_MESSAGE_CHARS;

  return (
    <section className="screen screen--paper" aria-label="じぶん">
      <h1 className="screen-title">じぶん</h1>
      <div className="me-card">
        <Avatar settings={avatar} scale={2} bob />
        <button className="px-button" onClick={onEditAvatar}>
          アバターをつくる
        </button>
        <p className="me-card__hint">すれちがった人には、このカードが届きます</p>
      </div>
      <form
        className="me-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const error = await onSave({ name, message });
          setStatus(error ?? "保存しました");
        }}
      >
        <label>
          <span className="field-label">
            なまえ <span className={nameLen > MAX_NAME_CHARS ? "over" : ""}>{nameLen}/{MAX_NAME_CHARS}</span>
          </span>
          <input value={name} onChange={(e) => (setName(e.target.value), setStatus(undefined))} placeholder="ニックネーム" />
        </label>
        <label>
          <span className="field-label">
            ひとこと <span className={messageLen > MAX_MESSAGE_CHARS ? "over" : ""}>{messageLen}/{MAX_MESSAGE_CHARS}</span>
          </span>
          <textarea
            value={message}
            rows={3}
            onChange={(e) => (setMessage(e.target.value), setStatus(undefined))}
            placeholder="すれちがった人へのあいさつ"
          />
        </label>
        <button className="px-button px-button--primary" disabled={tooLong}>
          保存する
        </button>
        <p className="status" role="status">
          {status}
        </p>
      </form>
    </section>
  );
}
