import type { CSSProperties } from "react";
import { Sprite } from "../../pixel/Sprite";
import { Shiori } from "./Shiori";
import { formatCount, formatRate } from "./text";
import { ART_PALETTE, FACILITY_ART, KEEPER_ART, TOOL_ART } from "./toolArt";
import type { Facility, FacilityId, LibraryState, Tool, ToolId } from "./types";
import type { LibraryActions } from "./useLibrary";
import "./ToolsTab.css";

interface Props {
  state: LibraryState;
  actions: LibraryActions;
}

const TOOL_NAMES: Record<ToolId, string> = {
  cart: "台車",
  truck: "ブックトラック",
  ladder: "脚立",
  light: "照明",
  sorter: "仕分け機",
};

/** 効き目の数は画面の固定の文言(設計書の表)。建てたあとは after だけを出す */
const FACILITY_TEXT: Record<FacilityId, { name: string; label: string; before: string; after: string }> = {
  reading_room: { name: "閲覧室", label: "渡した本の効き目", before: "×1", after: "×2" },
  board: { name: "掲示板", label: "会った人 1人ごとに", before: "+10%", after: "+20%" },
  roster: { name: "名簿", label: "★1つごとの速さ", before: "+50%", after: "+70%" },
  catalog: { name: "目録室", label: "持っていない巻の出やすさ", before: "ふつう", after: "高い" },
  lounge: { name: "休憩室", label: "留守の上限", before: "12時間", after: "24時間" },
  welcome_party: { name: "歓迎会", label: "初めて会った人から24時間 全体の速さ", before: "×1", after: "×2" },
  connoisseur: { name: "目利き", label: "掘り出し物の出る確率", before: "2%", after: "2.4%" },
};

/** 丸めると同じ数に見えるときは、違いが見えるまで小数の桁を増やす */
const showPair = (now: number, next: number, format: (n: number) => string): [string, string] => {
  for (const digits of [1, 2, 3]) {
    if (format(now) !== format(next) || now >= 1e6) break;
    const fixed = (n: number) => n.toLocaleString("ja-JP", { minimumFractionDigits: digits, maximumFractionDigits: digits });
    if (fixed(now) !== fixed(next)) return [fixed(now), fixed(next)];
  }
  return [format(now), format(next)];
};

const formatMultiplier = (n: number) => `×${Number(n.toFixed(2))}`;

/** 道具の説明を「何が」と「今 → 買ったあと」に分ける */
function toolChange(tool: Tool, helpersHere: boolean): { what: string; change: string } {
  const pair = (format: (n: number) => string, unit = " 冊") => {
    const [now, next] = showPair(tool.now, tool.next, format);
    return `${now} → ${next}${unit}`;
  };
  switch (tool.id) {
    case "cart":
      return { what: "1タップ", change: pair(formatCount) };
    case "truck":
    case "sorter":
      return { what: "毎秒", change: pair(formatRate) };
    case "ladder":
      return helpersHere
        ? { what: "手伝い 毎秒", change: pair(formatRate) }
        : { what: "手伝い", change: pair(formatMultiplier, "") };
    case "light":
      return { what: "留守 1時間", change: pair(formatCount) };
  }
}

/** 買える / もう少し(半分以上たまった) / まだ遠い */
const buyState = (price: number, shiori: number) => (shiori >= price ? "can" : shiori >= price / 2 ? "near" : "far");

/** 値段だけのボタン。もう少しのときは、たまった分だけ色で埋まる */
function PriceButton(props: {
  price: number;
  shiori: number;
  color: string;
  label: string;
  onBuy: () => void;
}) {
  const { price, shiori, color, label, onBuy } = props;
  const state = buyState(price, shiori);
  return (
    <button
      type="button"
      className={`library-tools__buy library-tools__buy--${state}`}
      style={{ "--color": color, "--fill": `${state === "near" ? Math.floor((shiori / price) * 100) : 0}%` } as CSSProperties}
      disabled={state !== "can"}
      aria-label={`${label} しおり ${formatCount(price)}`}
      onClick={onBuy}
    >
      <Shiori amount={price} />
    </button>
  );
}

function ToolCard({ tool, state, actions }: { tool: Tool; state: LibraryState; actions: LibraryActions }) {
  const helpersHere = state.helpers.some((h) => h.leaves_in_secs !== null);
  const { what, change } = toolChange(tool, helpersHere);
  const name = TOOL_NAMES[tool.id];
  return (
    <li className="library-tools__card">
      <div className="library-tools__art">
        <Sprite bitmap={TOOL_ART[tool.id]} palette={ART_PALETTE} scale={4} />
        <span className="library-tools__count">×{tool.count}</span>
      </div>
      <div className="library-tools__body">
        <div className="library-tools__name">{name}</div>
        <div className="library-tools__desc">
          <span>{what}</span>
          <span className="library-tools__nowrap">{change}</span>
        </div>
        <PriceButton
          price={tool.price}
          shiori={state.shiori}
          color="var(--pink)"
          label={`${name}を買う`}
          onBuy={() => void actions.buyTool(tool.id)}
        />
      </div>
    </li>
  );
}

function FacilityRow({ facility, shiori, actions }: { facility: Facility; shiori: number; actions: LibraryActions }) {
  const text = FACILITY_TEXT[facility.id];
  return (
    <li className="library-tools__facility">
      <Sprite bitmap={FACILITY_ART[facility.id]} palette={ART_PALETTE} scale={3} />
      <div className="library-tools__facility-text">
        <div className="library-tools__name">{text.name}</div>
        <div className="library-tools__desc">
          {text.label} {facility.built ? "" : `${text.before} → `}
          {text.after}
        </div>
      </div>
      {facility.built ? (
        <span className="library-tools__built" role="img" aria-label={`${text.name} 工事ずみ`}>
          工事ずみ
        </span>
      ) : (
        <PriceButton
          price={facility.price}
          shiori={shiori}
          color="var(--yellow)"
          label={`${text.name}の工事をする`}
          onBuy={() => void actions.buyFacility(facility.id)}
        />
      )}
    </li>
  );
}

/** 購買部の店先。もう少しで買える道具があれば、店番が教える */
function ShopFront({ state }: { state: LibraryState }) {
  const near = state.tools.find((t) => buyState(t.price, state.shiori) === "near");
  return (
    <div className="library-tools__front">
      <div className="library-tools__sign">購買部</div>
      <Sprite bitmap={KEEPER_ART} palette={ART_PALETTE} scale={4} className="library-tools__keeper" />
      <p className="library-tools__says">{near ? `${TOOL_NAMES[near.id]}まで、あと少しだね` : "いらっしゃい"}</p>
    </div>
  );
}

/** 道具と施設を買う画面 */
export function ToolsTab({ state, actions }: Props) {
  return (
    <div className="library-tools">
      <ShopFront state={state} />
      <h2 className="library-tools__heading">道具</h2>
      <ul className="library-tools__grid">
        {state.tools.map((tool) => (
          <ToolCard key={tool.id} tool={tool} state={state} actions={actions} />
        ))}
      </ul>
      {state.facilities.length > 0 && <h2 className="library-tools__heading">工事</h2>}
      <ul className="library-tools__facilities">
        {state.facilities.map((facility) => (
          <FacilityRow key={facility.id} facility={facility} shiori={state.shiori} actions={actions} />
        ))}
      </ul>
    </div>
  );
}
