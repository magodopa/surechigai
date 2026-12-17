import { Icon } from "../pixel/Icon";
import type { IconName } from "../pixel/icons";

export type Tab = "plaza" | "people" | "play" | "me";

const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: "plaza", label: "広場", icon: "plaza" },
  { id: "people", label: "みんな", icon: "people" },
  { id: "play", label: "あそぶ", icon: "play" },
  { id: "me", label: "じぶん", icon: "me" },
];

/** たまごっち風のアイコン列。画面の下に並ぶ */
export function NavBar({ current, onChange }: { current: Tab; onChange: (t: Tab) => void }) {
  return (
    <nav className="nav" aria-label="メニュー">
      {TABS.map((t) => (
        <button
          key={t.id}
          className={`nav__item ${current === t.id ? "is-current" : ""}`}
          aria-current={current === t.id ? "page" : undefined}
          onClick={() => onChange(t.id)}
        >
          <Icon name={t.icon} scale={3} />
          <span>{t.label}</span>
        </button>
      ))}
    </nav>
  );
}
