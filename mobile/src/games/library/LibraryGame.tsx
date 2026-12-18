import "./library.css";
import { useState } from "react";
import { AwayScreen } from "./AwayScreen";
import { FoundDialog } from "./FoundDialog";
import { HelpersTab } from "./HelpersTab";
import { MetBanner } from "./MetBanner";
import { PickedSheet } from "./PickedSheet";
import { ShelfTab } from "./ShelfTab";
import { StacksTab } from "./StacksTab";
import { StatusBar } from "./StatusBar";
import { TabBar, type Tab } from "./TabBar";
import { ToolsTab } from "./ToolsTab";
import { useLibrary } from "./useLibrary";

/** ミニゲーム「書庫のさがしもの」。画面の切りかえだけを持ち、中身は各ファイルに分けている */
export function LibraryGame() {
  const { state, away, met, error, actions, closeAway, closeMet } = useLibrary();
  const [tab, setTab] = useState<Tab>("stacks");
  const [choosing, setChoosing] = useState(false);

  if (!state) return <p className="library__message">{error ?? "書庫を開いています…"}</p>;
  if (away) return <AwayScreen report={away} onClose={closeAway} />;

  // 本を選ぶ画面や「見つけた!」が出ている間は、すれちがいの帯を待たせる
  const banner = !choosing && !state.found ? met : undefined;

  return (
    <div className="library">
      <StatusBar state={state} />
      {banner && <MetBanner notice={banner} onClose={closeMet} />}
      {error && (
        <p className="library__message" role="alert">
          {error}
        </p>
      )}
      <div className="library__body">
        {tab === "stacks" && <StacksTab state={state} actions={actions} onOpenPicked={() => setChoosing(true)} />}
        {tab === "tools" && <ToolsTab state={state} actions={actions} />}
        {tab === "helpers" && <HelpersTab state={state} />}
        {tab === "shelf" && <ShelfTab state={state} />}
      </div>
      <TabBar tab={tab} onChange={setTab} />
      {choosing && <PickedSheet state={state} actions={actions} onClose={() => setChoosing(false)} />}
      {state.found && <FoundDialog library={state.library} onNext={actions.nextLibrary} />}
    </div>
  );
}
