import "./TabBar.css";

export type Tab = "stacks" | "tools";

const TABS: { id: Tab; label: string }[] = [
  { id: "stacks", label: "書庫" },
  { id: "tools", label: "道具" },
];

interface Props {
  tab: Tab;
  onChange: (tab: Tab) => void;
}

export function TabBar({ tab, onChange }: Props) {
  return (
    <nav className="library-tabs" aria-label="書庫のさがしもの">
      {TABS.map((t) => (
        <button key={t.id} aria-current={t.id === tab ? "page" : undefined} onClick={() => onChange(t.id)}>
          {t.label}
        </button>
      ))}
    </nav>
  );
}
