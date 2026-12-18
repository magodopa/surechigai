import { INK } from "../../pixel/avatarSprite";
import type { Category } from "./catalog";
import { CLOUD } from "../../pixel/scene";
import type { Bitmap, Palette } from "../../pixel/Sprite";

export type SpriteArt = { bitmap: Bitmap; palette: Palette };

/** 材料は幅12ドットにそろえる。喫茶の落ち着いた色に合わせて、彩度を抑えた色にしてある */
export const INGREDIENT_SPRITES: Record<string, SpriteArt> = {
  coffee_bean: {
    bitmap: ["....oooo....", "...obbbbo...", "..obbdbbbo..", "..obbdbbbo..", "..obbbdbbo..", "..obbbdbbo..", "..obbbbdbo..", "...obbbdo...", "....oooo...."],
    palette: { o: INK, b: "#B8733A", d: "#7A4520" },
  },
  milk: {
    bitmap: ["....oooo....", "....owwo....", "...oowwoo...", "..owwwwwwo..", "..obbbbbbo..", "..obbbbbbo..", "..owwwwwwo..", "..owwwwwwo..", "..oooooooo.."],
    palette: { o: INK, w: "#FFFFFF", b: "#A9CBD8" },
  },
  bread: {
    bitmap: ["...oooooo...", "..obbbbbbo..", ".obccccccbo.", ".obccccccbo.", "..obccccbo..", "..obccccbo..", "..obccccbo..", "..obbbbbbo..", "..oooooooo.."],
    palette: { o: INK, b: "#D08A4E", c: "#FFE7B8" },
  },
  sugar: {
    bitmap: ["...oooooo...", "...owwwwo...", "...owwwwo...", "...osssso...", "oooooooooooo", "owwwwoowwwwo", "owwwwoowwwwo", "ossssoosssso", "oooooooooooo"],
    palette: { o: INK, w: "#FFFFFF", s: "#E3D8C6" },
  },
  strawberry: {
    bitmap: ["....gg.g....", "...ggggg....", "..oooggooo..", ".orrrrrrrro.", ".orryrrryro.", ".orrrrrrrro.", "..orryrrro..", "..orrrrrro..", "...orryro...", "....orro....", ".....oo....."],
    palette: { o: INK, g: "#7DA86A", r: "#E07A72", y: "#FFF4B0" },
  },
  egg: {
    bitmap: ["....oooo....", "...owwwwo...", "..owwhwwwo..", "..owhwwwwo..", ".owwwwwwwwo.", ".owwwwwwwwo.", ".owwwwwwwso.", "..owwwwsso..", "...oooooo..."],
    palette: { o: INK, w: "#F4EBDA", h: "#FFFFFF", s: "#DCCDB2" },
  },
  butter: {
    bitmap: ["..oooooooo..", "..ohhhhhho..", "..oyyyyyyo..", "..oyyyyyyo..", "..oyyyyyyo..", "oooooooooooo", "oddddddddddo", ".oooooooooo."],
    palette: { o: INK, h: "#F8E9B8", y: "#EFD58A", d: "#F6F0E4" },
  },
  tea_leaf: {
    bitmap: ["........ooo.", "......oogggo", ".....oggglgo", "....ogggglo.", "...ogggglgo.", "..oggglggo..", "..ogglggo...", "..olgggo....", ".oloooo.....", "ol.........."],
    palette: { o: INK, g: "#7FA36A", l: "#5C7F4C" },
  },
  honey: {
    bitmap: ["...oooooo...", "...occcco...", "..oooooooo..", ".oyyyyyyyyo.", ".oyywyyyyyo.", ".oyywyyyyyo.", ".oyyyyyyyyo.", ".odyyyyyydo.", "..oooooooo.."],
    palette: { o: INK, c: "#FF9F5A", y: "#E9BE55", w: "#F6E3AE", d: "#C99A3A" },
  },
  chocolate: {
    bitmap: [".oooooooooo.", ".ohcdhcdhco.", ".occdccdcco.", ".oddddddddo.", ".ohcdhcdhco.", ".occdccdcco.", ".oooooooooo.", ".owwwwwwwwo.", ".owwwwwwwwo.", ".oooooooooo."],
    palette: { o: INK, h: "#A8754F", c: "#8A5A3C", d: "#6B4029", w: "#C46F5F" },
  },
  vanilla: {
    bitmap: ["........oo..", ".......owwo.", "......owywwo", "......oowwo.", ".....oppoo..", "....oppo....", "...oppo.....", "..oppo......", ".oppo.......", ".ooo........"],
    palette: { o: INK, w: "#F6EFD9", y: "#E9CF7A", p: "#6E4A33" },
  },
  matcha: {
    bitmap: ["....oooo....", "...ogglgo...", "..oggggggo..", "oooooooooooo", "obbbbbbbbbbo", "obbbbbbbbbbo", ".obbbbbbbbo.", "..oooooooo.."],
    palette: { o: INK, g: "#8FAE5E", l: "#B6CC86", b: "#B48F6E" },
  },
};

export const COIN: SpriteArt = {
  bitmap: ["..oooo..", ".oyyyyo.", "oyyhyyyo", "oyhyyyyo", "oyyyyyyo", "oyyyyydo", ".oyyddo.", "..oooo.."],
  palette: { o: INK, y: "#FFD23F", h: "#FFF4B0", d: "#E8B520" },
};

export const PARCEL: SpriteArt = {
  bitmap: ["....oo.oo...", ".....ooo....", "oooooooooooo", "oKKKKKoKKKKo", "okkkkkokkkko", "oooooooooooo", "okkkkkokkkko", "okkkkkokkkko", "oooooooooooo"],
  palette: { o: INK, K: "#F0C890", k: "#D9A866" },
};

export const WINDOW_CLOUD: SpriteArt = { bitmap: CLOUD, palette: { o: "#93B4C2", w: "#F4F7F6", g: "#DCE7EA" } };

export const STEAM: SpriteArt = {
  bitmap: ["......s....s......", ".......s....s.....", "......s....s......"],
  palette: { s: "#D7CCBA" },
};

export const CUP: SpriteArt = {
  bitmap: [
    ".oooooooooooooo...",
    "offfffhhffhhfffo..",
    "offffffhhhhffffooo",
    "oppppppppppppppo.o",
    "oqpppppppppppppo.o",
    "oqpppppppppppppooo",
    ".oqppppppppppppo..",
    ".oppppppppppppo...",
    "..oppppppppppo....",
    "oooooooooooooooooo",
    ".oddddddddddddddo.",
    "..oooooooooooooo..",
  ],
  palette: { o: INK, f: "#D6A673", h: "#F5E7CF", p: "#F6F0E4", q: "#FFFFFF", d: "#E9DFCD" },
};

export const PLATE: SpriteArt = {
  bitmap: [
    "......oooooo......",
    "....oohhffffoo....",
    "...offhfffffffo...",
    "..offffffffffffo..",
    "..otttttttttttto..",
    "..offffffffffffo..",
    "..offffffffffffo..",
    "oooooooooooooooooo",
    "oppppppppppppppppo",
    ".oqqppppppppppqqo.",
    "..oooooooooooooo..",
  ],
  palette: { o: INK, f: "#D6A673", h: "#F5E7CF", t: "#F6F0E4", p: "#FFFCF6", q: "#E9DFCD" },
};

/** ふしぎな料理は種類がないので、皿に盛る */
export const dishSprite = (category: Category | null): SpriteArt => (category === "drink" ? CUP : PLATE);

const POT_PALETTE: Palette = { o: INK, p: "#C46F5F", h: "#E0988A", s: "#A4574A", k: "#B9845A" };

export const LID: SpriteArt = {
  bitmap: ["........oooo........", "........okko........", "....oooooooooooo....", "..oohhpppppppppsoo..", ".oooooooooooooooooo."],
  palette: POT_PALETTE,
};

export const POT: SpriteArt = {
  bitmap: [
    "..ohhppppppppppsso..",
    "ooohpppppppppppssooo",
    "o.ohpppppppppppsso.o",
    "ooohpppppppppppssooo",
    "..oppppppppppppsso..",
    "..opppppppppppssso..",
    "..osssssssssssssso..",
    "...oooooooooooooo...",
  ],
  palette: POT_PALETTE,
};

export const SMOKE: SpriteArt = {
  bitmap: ["...ss....", ".ssllss..", "sllllllss", "sllllllls", ".sslllss.", "...sss..."],
  palette: { s: "#8F879A", l: "#B9B2BF" },
};

export const SPARKLE: SpriteArt = {
  bitmap: ["..y..", "..y..", "yywyy", "..y..", "..y.."],
  palette: { y: "#FFF4B0", w: "#FFFFFF" },
};

export const CAFE_BUILDING: SpriteArt = {
  bitmap: [
    "........................oooo......",
    "........................obbo......",
    "........................obbo......",
    ".......ooooooooooooooooooooo......",
    "......orrrrrrrrrrrrrrrrrrrro......",
    ".....orrrdrrrdrrrdrrrdrrrdrro.....",
    "....orrrrrrrrrrrrrrrrrrrrrrrro....",
    "...orrrdrrrdrrrdrrrdrrrdrrrdrro...",
    "..orrrrrrrrrrrrrrrrrrrrrrrrrrrro..",
    ".oooooooooooooooooooooooooooooooo.",
    "...ovvvvvvvvvvvvvvvvvvvvvvvvvvo...",
    "...owwwwwwwwwwwwwwwwwwwwwwwwwwo...",
    "...owoooooooooooooowwwwwwwwwwwo...",
    "...oworrccrrccrrccowwwwwwwwwwwo...",
    "...oworrccrrccrrccowwoooooooowo...",
    "...owoooooooooooooowwottttttowo...",
    "...owwoyyyyoyyyyyowwwotyyyytowo...",
    "...owwoyyyyoyyyyyowwwotyyyytowo...",
    "...owwoyyyyoyyyyyowwwotyyyytowo...",
    "...owwoyyyyoyyyyyowwwotyyyytowo...",
    "...owwoyyyyoyyyyyowwwottttttowo...",
    "...owwoyyyyoyyyyyowwwottttctowo...",
    "...owwoooooooooooowwwottttttowo...",
    "...owwwwwwwwwwwwwwwwwottttttowo...",
    "...owwwwwwwwwwwwwwwwwottttttowo...",
    "...ooooooooooooooooooottttttooo...",
  ],
  palette: { o: INK, r: "#B8655A", d: "#97493F", w: "#F6EEDD", v: "#E3D6BD", c: "#FFFCF6", y: "#F3DFA2", t: "#A26E4A", b: "#B9845A" },
};

export const HILL: SpriteArt = {
  bitmap: [
    ".......................................ooooooooooooooooooooooooooooooooooooooooooooooooooo",
    "....................................oooppppppppppppppppppppppppppppppppppppppppppppppppppp",
    ".................................ooopppppppppppppppppppppppppppppppppppppppppppppppppppppp",
    "..............................oooppppppggggggggggggggggggggggggggggggggggggggggggggggggggg",
    "...........................oooppppppgggggggggggggggggggggggggggggggggggggggggggggggggggggg",
    "........................oooppppppggggggggggggggggggggggggggggggggggggggggggggggggggggggggg",
    "......................ooppppppgggggggggggggggggggggggggggggggggggggggggggggggggggggggggggg",
    "...................ooopppppggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggg",
    "................ooopppppgggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggg",
    ".............oooppppppgggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggg",
    "..........oooppppppggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggg",
    ".......oooppppppgggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggg",
    "oooooooppppppggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggg",
    "ppppppppppgggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggg",
    "pppppppggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggg",
    "gggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggg",
    "gggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggg",
    "gggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggg",
    "gggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggg",
    "gggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggg",
  ],
  palette: { o: INK, p: "#D9C7A0", g: "#9DB57F" },
};

export const HILL_TREE_PALETTE: Palette = { o: INK, g: "#7F9F6C", l: "#A3BD88", d: "#67855A", b: "#8E6042" };
