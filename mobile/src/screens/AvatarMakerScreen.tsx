import "./AvatarMakerScreen.css";
import { useState } from "react";
import { MAKER_TABS, type Field } from "../avatar/makerTabs";
import { randomAvatar, type AvatarSettings } from "../avatar/settings";
import { Avatar } from "../pixel/Avatar";

interface Props {
  initial: AvatarSettings;
  onSave: (avatar: AvatarSettings) => void;
  onCancel: () => void;
  /** 左上のボタンの文字。はじめの設定では「もどる」にする */
  cancelLabel?: string;
}

type Change = (key: keyof AvatarSettings, value: number) => void;

/** アバターを作る画面。上に大きなプレビュー、その下にタブと候補を並べる */
export function AvatarMakerScreen({ initial, onSave, onCancel, cancelLabel = "やめる" }: Props) {
  const [draft, setDraft] = useState(initial);
  const [tabId, setTabId] = useState(MAKER_TABS[0].id);
  const tab = MAKER_TABS.find((t) => t.id === tabId) ?? MAKER_TABS[0];
  const change: Change = (key, value) => setDraft((d) => ({ ...d, [key]: value }));

  return (
    <section className="maker" aria-label="アバターをつくる">
      <header className="maker__bar">
        <button className="px-button" onClick={onCancel}>
          {cancelLabel}
        </button>
        <h1>アバターをつくる</h1>
        <button className="px-button" onClick={() => setDraft((d) => randomAvatar(Math.random, d.gender))}>
          おまかせ
        </button>
      </header>

      <div className="maker__stage">
        <Avatar settings={draft} scale={4} bob />
      </div>

      <div className="maker__tabs" role="tablist" aria-label="パーツ">
        {MAKER_TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={t.id === tab.id}
            className={`maker__tab ${t.id === tab.id ? "is-current" : ""}`}
            onClick={() => setTabId(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="maker__panel" role="tabpanel" aria-label={tab.label}>
        {tab.fields.map((f) => (
          <FieldView key={f.key} field={f} draft={draft} onChange={change} />
        ))}
      </div>

      <footer className="maker__foot">
        <button className="px-button px-button--primary" onClick={() => onSave(draft)}>
          これにする
        </button>
      </footer>
    </section>
  );
}

function FieldView({ field, draft, onChange }: { field: Field; draft: AvatarSettings; onChange: Change }) {
  const value = draft[field.key];
  return (
    <fieldset className="field">
      <legend>{field.label}</legend>
      {field.kind === "pick" && <PickField field={field} draft={draft} onChange={onChange} />}
      {field.kind === "color" && (
        <div className="swatches">
          {field.colors.map((c, i) => (
            <button
              key={c}
              className={`swatch ${i === value ? "is-current" : ""}`}
              style={{ background: c }}
              aria-label={`${field.label} ${i + 1}`}
              aria-pressed={i === value}
              onClick={() => onChange(field.key, i)}
            />
          ))}
        </div>
      )}
      {field.kind === "step" && (
        <div className="stepper">
          <button className="px-button" disabled={value <= 0} onClick={() => onChange(field.key, value - 1)} aria-label={`${field.label}をへらす`}>
            −
          </button>
          <span className="stepper__dots" aria-label={`${value + 1} / ${field.max + 1}`}>
            {Array.from({ length: field.max + 1 }, (_, i) => (
              <i key={i} className={i <= value ? "is-on" : ""} />
            ))}
          </span>
          <button className="px-button" disabled={value >= field.max} onClick={() => onChange(field.key, value + 1)} aria-label={`${field.label}をふやす`}>
            ＋
          </button>
        </div>
      )}
      {field.kind === "choice" && (
        <div className="chips">
          {field.options.map((o, i) => (
            <button key={o} className={`chip ${i === value ? "is-current" : ""}`} aria-pressed={i === value} onClick={() => onChange(field.key, i)}>
              {o}
            </button>
          ))}
        </div>
      )}
    </fieldset>
  );
}

/** 候補を、そのパーツにしたときのアバターで並べる。数が多いものはまとまりごとに分ける */
function PickField({ field, draft, onChange }: { field: Extract<Field, { kind: "pick" }>; draft: AvatarSettings; onChange: Change }) {
  const value = draft[field.key];
  const [group, setGroup] = useState(() => field.groups?.of(value));
  const shown = Array.from({ length: field.count }, (_, i) => i).filter((i) => !field.groups || field.groups.of(i) === group);
  return (
    <>
      {field.groups && (
        <div className="chips">
          {field.groups.names.map((g) => (
            <button key={g} className={`chip ${g === group ? "is-current" : ""}`} aria-pressed={g === group} onClick={() => setGroup(g)}>
              {g}
            </button>
          ))}
        </div>
      )}
      <div className={`picks picks--${field.crop ?? "full"}`}>
        {shown.map((i) => (
          <button
            key={i}
            className={`pick ${i === value ? "is-current" : ""}`}
            aria-label={field.names?.(i) ?? `${field.label} ${i + 1}`}
            aria-pressed={i === value}
            onClick={() => onChange(field.key, i)}
          >
            <Avatar settings={{ ...draft, [field.key]: i }} crop={field.crop} scale={field.crop === "face" ? 4 : field.crop ? 2 : 1} />
          </button>
        ))}
      </div>
    </>
  );
}
