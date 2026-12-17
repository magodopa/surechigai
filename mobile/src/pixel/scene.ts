import type { Bitmap, Palette } from "./Sprite";
import { INK } from "./avatarSprite";

/** 広場の背景に置くドット絵。キャンパスの建物、木、雲 */

export const CLOUD: Bitmap = [
  "....oooo........",
  "...owwwwo.oooo..",
  "..owwwwwwowwwwo.",
  ".owwwwwwwwwwwwwo",
  "owwwwwwwwwwwwwwo",
  "oggggggggggggggo",
  ".oooooooooooooo.",
];

export const CLOUD_PALETTE: Palette = { o: "#7CB8E8", w: "#FFFFFF", g: "#DDEFFF" };

/** 時計台のある校舎 */
export const CAMPUS: Bitmap = [
  "...............oo...............",
  "..............oaao..............",
  ".............oaaaao.............",
  "............oaaaaaao............",
  "............owwwwwwo............",
  "............owyyyywo............",
  "............oyccocyo............",
  "............oyccooyo............",
  "............owyyyywo............",
  "..oooooooooooooooooooooooooooo..",
  ".oaaaaaaaaaaaaaaaaaaaaaaaaaaaao.",
  "oaaaaaaaaaaaaaaaaaaaaaaaaaaaaaao",
  "owwwwwwwwwwwwwwwwwwwwwwwwwwwwwwo",
  "owbbwwbbwwbbwwwwwwwwbbwwbbwwbbwo",
  "owbbwwbbwwbbwwwwwwwwbbwwbbwwbbwo",
  "owwwwwwwwwwwwwwwwwwwwwwwwwwwwwwo",
  "owbbwwbbwwbbwwoooowwbbwwbbwwbbwo",
  "owbbwwbbwwbbwwoddowwbbwwbbwwbbwo",
  "owwwwwwwwwwwwwoddowwwwwwwwwwwwwo",
  "owwwwwwwwwwwwwoddowwwwwwwwwwwwwo",
  "oooooooooooooooooooooooooooooooo",
];

export const CAMPUS_PALETTE: Palette = {
  o: INK,
  a: "#FF7A9C",
  w: "#FFF4D6",
  b: "#5EC8FF",
  d: "#B8733A",
  y: "#FFC800",
  c: "#FFFFFF",
};

export const TREE: Bitmap = [
  "....oooo....",
  "..oogggoo...",
  ".ogglgggoo..",
  "oggllggggo..",
  "ogglgggggoo.",
  "ogggggggggo.",
  "oggggggdggo.",
  ".oggggdggo..",
  "..oooobooo..",
  ".....obo....",
  ".....obo....",
  "....oooo....",
];

export const TREE_PALETTE: Palette = { o: INK, g: "#4CC15A", l: "#8EE07A", d: "#33994A", b: "#A0612E" };

export const FLOWER: Bitmap = [".p.", "pyp", ".p.", ".g."];
export const FLOWER_PALETTE: Palette = { p: "#FF6FB5", y: "#FFE14D", g: "#33994A" };
