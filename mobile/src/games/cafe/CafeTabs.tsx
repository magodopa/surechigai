export type Screen = "deliveries" | "kitchen" | "sales" | "shop";

const TABS: { id: Screen; label: string }[] = [
  { id: "deliveries", label: "おとどけもの" },
  { id: "kitchen", label: "キッチン" },
  { id: "sales", label: "営業" },
  { id: "shop", label: "ショップ" },
];

export function CafeTabs({ current, onChange }: { current: Screen; onChange: (screen: Screen) => void }) {
  return (
    <nav className="cafe-tabs" aria-label="喫茶のメニュー">
      {TABS.map((tab) => (
        <button
          key={tab.id}
          className={`cafe-tabs__item ${current === tab.id ? "is-current" : ""}`}
          aria-current={current === tab.id ? "page" : undefined}
          onClick={() => onChange(tab.id)}
        >
          {tab.label}
        </button>
      ))}
    </nav>
  );
}
