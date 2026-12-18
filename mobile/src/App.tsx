import "@fontsource/dotgothic16";
import { useEffect, useRef, useState } from "react";
import type { HistoryItem } from "./api";
import { NavBar, type Tab } from "./components/NavBar";
import { PersonSheet } from "./components/PersonSheet";
import { useMyAvatar } from "./avatar/myAvatar";
import { AvatarMakerScreen } from "./screens/AvatarMakerScreen";
import { GateScreen } from "./screens/GateScreen";
import { MeScreen } from "./screens/MeScreen";
import { OnboardingScreen } from "./screens/OnboardingScreen";
import { PeopleScreen } from "./screens/PeopleScreen";
import { PlayScreen } from "./screens/PlayScreen";
import { PlazaScreen } from "./screens/PlazaScreen";
import { StartupErrorScreen } from "./screens/StartupErrorScreen";
import "./styles.css";
import { useSurechigai } from "./useSurechigai";

export default function App() {
  const { startupError, profile, history, arrivals, status, saveProfile, setEnabled, regenerateKey, welcomeAll } = useSurechigai();
  const [tab, setTab] = useState<Tab>("plaza");
  const [gateOpen, setGateOpen] = useState(false);
  const [makerOpen, setMakerOpen] = useState(false);
  const [myAvatar, saveMyAvatar, madeAvatar] = useMyAvatar();
  /** はじめの設定を出しているか。名前かアバターがまだのときに出す */
  const [settingUp, setSettingUp] = useState<boolean>();
  const [selected, setSelected] = useState<HistoryItem>();
  const loaded = profile !== undefined && history !== undefined;

  // 開いたときに、まだ出迎えていない人がいれば、まずゲートで出迎える
  const checkedOnOpen = useRef(false);
  useEffect(() => {
    if (loaded && settingUp === undefined) setSettingUp(!profile.name || !madeAvatar);
  }, [loaded, settingUp, profile, madeAvatar]);
  useEffect(() => {
    if (!loaded || checkedOnOpen.current) return;
    checkedOnOpen.current = true;
    if (arrivals.length > 0) setGateOpen(true);
  }, [loaded, arrivals.length]);

  // 起動時に core を開けなかったときは、理由を出す(鍵が読めないだけなら作り直せる)
  if (startupError) return <StartupErrorScreen error={startupError} onRegenerateKey={regenerateKey} />;

  if (!loaded || settingUp === undefined) return <div className="app app--message">よみこみ中…</div>;

  if (settingUp) {
    return (
      <div className="app">
        <OnboardingScreen
          initial={profile}
          onFinish={async (p, avatar) => {
            const error = await saveProfile(p);
            if (error) return error;
            saveMyAvatar(avatar);
            setSettingUp(false);
            setTab("plaza");
          }}
        />
      </div>
    );
  }

  if (makerOpen) {
    return (
      <div className="app">
        <AvatarMakerScreen
          initial={myAvatar}
          onSave={(a) => {
            saveMyAvatar(a);
            setMakerOpen(false);
          }}
          onCancel={() => setMakerOpen(false)}
        />
      </div>
    );
  }

  if (gateOpen && arrivals.length > 0) {
    return (
      <div className="app">
        <GateScreen
          arrivals={arrivals}
          onDone={() => {
            welcomeAll();
            setGateOpen(false);
            setTab("plaza");
          }}
        />
      </div>
    );
  }

  return (
    <div className="app">
      <main className="app__main">
        {tab === "plaza" && (
          <PlazaScreen
            encounters={history}
            myAvatar={myAvatar}
            arrivalCount={arrivals.length}
            onOpenGate={() => setGateOpen(true)}
            onSelect={setSelected}
          />
        )}
        {tab === "people" && <PeopleScreen encounters={history} onSelect={setSelected} />}
        {tab === "play" && <PlayScreen />}
        {tab === "me" && (
          <MeScreen
            profile={profile}
            avatar={myAvatar}
            status={status}
            onEditAvatar={() => setMakerOpen(true)}
            onSave={saveProfile}
            onToggle={setEnabled}
          />
        )}
      </main>
      <NavBar current={tab} onChange={setTab} />
      <PersonSheet person={selected} onClose={() => setSelected(undefined)} />
    </div>
  );
}
