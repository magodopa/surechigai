import "./PlayScreen.css";
import { useState } from "react";
import { GAMES } from "../games/registry";
import { Icon } from "../pixel/Icon";

/** ミニゲームの入り口。タイルを押すとそのゲームに切り替わる */
export function PlayScreen() {
  const [playing, setPlaying] = useState<string>();
  const game = GAMES.find((g) => g.id === playing);

  if (game) {
    const Game = game.component;
    return (
      <section className="screen screen--game" aria-label={game.title}>
        <header className="game-bar">
          <button className="icon-button" onClick={() => setPlaying(undefined)} aria-label="あそぶ画面にもどる">
            <Icon name="back" />
          </button>
          <h1>{game.title}</h1>
        </header>
        <div className="game-stage">
          <Game onExit={() => setPlaying(undefined)} />
        </div>
      </section>
    );
  }

  return (
    <section className="screen screen--paper" aria-label="あそぶ">
      <h1 className="screen-title">あそぶ</h1>
      <ul className="game-grid">
        {GAMES.map((g) => (
          <li key={g.id}>
            <button className="game-tile" style={{ background: g.color }} onClick={() => setPlaying(g.id)}>
              <Icon name="play" scale={4} />
              <span>{g.title}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
