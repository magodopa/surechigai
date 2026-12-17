import "@fontsource/dotgothic16";
import { useState } from "react";
import type { HistoryItem } from "./api";
import { NavBar, type Tab } from "./components/NavBar";
import { PersonSheet } from "./components/PersonSheet";
import { MeScreen } from "./screens/MeScreen";
import { PeopleScreen } from "./screens/PeopleScreen";
import { PlazaScreen } from "./screens/PlazaScreen";
import "./styles.css";
import { useSurechigai } from "./useSurechigai";

export default function App() {
  const { startupError, profile, history, saveProfile } = useSurechigai();
  const [tab, setTab] = useState<Tab>("plaza");
  const [selected, setSelected] = useState<HistoryItem>();
  const loaded = profile !== undefined && history !== undefined;


  // 起動時に core を開けなかったときは、理由だけを出す
  if (startupError) {
    return (
      <div className="app app--message">
        <p className="bubble">{startupError}</p>
      </div>
    );
  }

  if (!loaded) return <div className="app app--message">よみこみ中…</div>;


  return (
    <div className="app">
      <main className="app__main">
        {tab === "plaza" && (
          <PlazaScreen
            encounters={history}
            arrivalCount={0}
            onOpenGate={() => {}}
            onSelect={setSelected}
          />
        )}
        {tab === "people" && <PeopleScreen encounters={history} onSelect={setSelected} />}
        {tab === "me" && <MeScreen profile={profile} onSave={saveProfile} />}
      </main>
      <NavBar current={tab} onChange={setTab} />
      <PersonSheet person={selected} onClose={() => setSelected(undefined)} />
    </div>
  );
}
