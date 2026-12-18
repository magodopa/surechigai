import type { Bitmap, Palette } from "../../pixel/Sprite";
import type { FacilityId, ToolId } from "./types";

/** 道具・施設の絵に共通の色。n は木、s は肌の色(styles.css に変数がない) */
export const ART_PALETTE: Palette = {
  k: "var(--ink)",
  w: "var(--white)",
  r: "var(--pink)",
  y: "var(--yellow)",
  b: "var(--blue)",
  g: "var(--mint)",
  p: "var(--orange)",
  n: "#a0612e",
  s: "#ffd9b8",
};

/** 購買部の店番 */
export const KEEPER_ART: Bitmap = [
  "...yyyy...",
  "..yyyyyy..",
  ".yyyyyyyy.",
  "..kssssk..",
  "..sksskss.",
  "..ssrrss..",
  "...gggg...",
  "..gwwwwg..",
  ".sgwwwwgs.",
];

export const TOOL_ART:Record<ToolId, Bitmap> = {
  cart: ["k.........", "k.........", "k.rrybbgg.", "k.rrybbgg.", "kkkkkkkkkk", "k........k", ".kk....kk.", ".kk....kk."],
  truck: ["kkkkkkkkkk", "krrybbggpk", "krrybbggpk", "kkkkkkkkkk", "kggbbyrrpk", "kggbbyrrpk", "kkkkkkkkkk", ".kk....kk."],
  ladder: [
    ".pp....pp.",
    ".pppppppp.",
    ".pp....pp.",
    ".pp....pp.",
    ".pppppppp.",
    ".pp....pp.",
    ".pp....pp.",
    ".pppppppp.",
    ".pp....pp.",
  ],
  light: ["...kkkk...", "..kyyyyk..", ".kyyyyyyk.", "kkkkkkkkkk", "....kk....", "....kk....", "..kkkkkk.."],
  sorter: [
    ".rr..yy..bb.",
    ".rr..yy..bb.",
    "kkkkkkkkkkkk",
    "kwkwkwkwkwkk",
    "kkkkkkkkkkkk",
    ".kk......kk.",
  ],
};

export const FACILITY_ART: Record<FacilityId, Bitmap> = {
  reading_room: [
    "kkkkkkkkkkkk",
    "kwwwwkkwwwwk",
    "kwkkwkkwkkwk",
    "kwwwwkkwwwwk",
    "kwkkwkkwkkwk",
    "kwwwwkkwwwwk",
    "kkkkkkkkkkkk",
  ],
  board: [
    "kkkkkkkkkkkk",
    "kwrrwyywbbwk",
    "kwrrwyywbbwk",
    "kwwwwwwwwwwk",
    "kwggwwppwwwk",
    "kwggwwppwwwk",
    "kkkkkkkkkkkk",
    "....k..k....",
  ],
  roster: [
    "kkkkkkkkkk",
    "kbbwwwwwwk",
    "kbbwkkkkwk",
    "kbbwwwwwwk",
    "kbbwkkkkwk",
    "kbbwwwwwwk",
    "kbbwkkkwwk",
    "kkkkkkkkkk",
  ],
  catalog: [
    "kkkkkkkkkk",
    "knnnnnnnnk",
    "knnyyyynnk",
    "kkkkkkkkkk",
    "knnnnnnnnk",
    "knnyyyynnk",
    "kkkkkkkkkk",
  ],
  lounge: [
    "..kkkkkkkk..",
    ".kppppppppk.",
    ".kppppppppk.",
    "kkppppppppkk",
    "kppppppppppk",
    "kkkkkkkkkkkk",
    ".kk......kk.",
  ],
  welcome_party: [
    ".....yy.....",
    ".....kk.....",
    "..rrrrrrrr..",
    "..rwrwrwrw..",
    ".wwwwwwwwww.",
    ".bbbbbbbbbb.",
    "kkkkkkkkkkkk",
  ],
  connoisseur: [
    "..kkkk......",
    ".kwwwwk.....",
    "kwbwwwwk....",
    "kwwwwwwk....",
    ".kwwwwk.....",
    "..kkkkk.....",
    ".....kk.....",
    "......kk....",
    ".......kk...",
  ],
};
