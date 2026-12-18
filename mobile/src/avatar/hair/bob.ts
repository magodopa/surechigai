import type { HairArt } from "./art";

/** ボブとショート */
export const BOB_HAIRS: readonly HairArt[] = [
  {
    name: "ピクシー",
    lean: "f",
    top: -3,
    art: [
      ".........aaaaaaaaa..........", // -3
      ".......aahhaaaaaaaaaa.......", // -2
      "......ahaaaaaaaaaaaaaa......", // -1
      ".....aaaaaaaaaaaaaaaaaa.....", // 0
      ".....aaaaaaaaaaaaaaaaaa.....", // 1
      "....aaaaaaaaaaaaaaaaaaaa....", // 2
      "....aaaaaaaaaaaaaaaaaabb....", // 3
      "....aaaaaaaaaaaaaaabbsbb....", // 4
      "....aabaaaaaabaabbssssab....", // 5
      "....aabsbaabssbsssssssab....", // 6
      "....aassssssssssssssssaa....", // 7
      "....aassssssssssssssssaa....", // 8
      ".....bssssssssssssssssb.....", // 9
    ],
  },
  {
    name: "ショートウルフ",
    lean: "n",
    top: -3,
    art: [
      "..........aaaaaaaa..........", // -3
      "........aaaaaaaaaaaa........", // -2
      "......aahhaaaaaaaaaaaa......", // -1
      ".....aahaaaaaaaaaaaaaaa.....", // 0
      "....aaaaaaaaaaaaaaaaaaaa....", // 1
      "....aaaaaaaaaaaaaaaaaaaa....", // 2
      "....aaaaaaaaaaaaaaaaaaaa....", // 3
      "....aaaaaaaaabbaaaaaaaaa....", // 4
      "...aaaaababbsbbsbbabaaaaa...", // 5
      "...aaabsbssssssssssbsbaaa...", // 6
      "...aabssssssssssssssssbaa...", // 7
      "...aabssssssssssssssssbaa...", // 8
      "...aabssssssssssssssssbaa...", // 9
      "...aabssssssssssssssssbaa...", // 10
      "...aabssssssssssssssssbaa...", // 11
      "...aabssssssssssssssssbaa...", // 12
      "...aab.ssssssssssssss.baa...", // 13
      "...ab...ssssssssssss...ba...", // 14
      "...b......ssssssss......b...", // 15
    ],
  },
  {
    name: "前下がりボブ",
    lean: "f",
    top: -3,
    art: [
      ".........aaaaaaaaa..........", // -3
      ".......aahhaaaaaaaaaa.......", // -2
      "......ahaaaaaaaaaaaaaa......", // -1
      ".....aaaaaaaabaaaaaaaaa.....", // 0
      "....aaaaaaabssbaaaaaaaaa....", // 1
      "....aaaaaabssssbaaaaaaaa....", // 2
      "....aaaaabssssssbaaaaaaa....", // 3
      "....aaaabssssssssbaaaaaa....", // 4
      "....aaabsssssssssssbaaaa....", // 5
      "....aabsssssssssssssbaaa....", // 6
      "....aassssssssssssssssaa....", // 7
      "....aassssssssssssssssaa....", // 8
      "....aassssssssssssssssaa....", // 9
      "....aaassssssssssssssaaa....", // 10
      ".....aaassssssssssssaaa.....", // 11
      "......aaassssssssssaaa......", // 12
      ".......aabssssssssbaa.......", // 13
      "........bbssssssssbb........", // 14
    ],
  },
  {
    name: "ミニボブ",
    lean: "f",
    top: -3,
    art: [
      "..........aaaaaaaa..........", // -3
      "........aaaaaaaaaaaa........", // -2
      "......aahhaaaaaaaaaaaa......", // -1
      ".....aahaaaaaaaaaaaaaaa.....", // 0
      "....aaaaaaaaaaaaaaaaaaaa....", // 1
      "....aaaaaaaaaaaaaaaaaaaa....", // 2
      "...aaaaaaaaaaaaaaaaaaaaaa...", // 3
      "...aaaaaaaaaaaaaaaaaaaaaa...", // 4
      "...aaaaaaaaaaaaaaaaaaaaaa...", // 5
      "...aaaaaaaaaaaaaaaaaaaaaa...", // 6
      "...aaassssssssssssssssaaa...", // 7
      "...aaassssssssssssssssaaa...", // 8
      "...aaassssssssssssssssaaa...", // 9
      "...aaassssssssssssssssaaa...", // 10
      "...bbbbssssssssssssssbbbb...", // 11
    ],
  },
  {
    name: "内巻きボブ",
    lean: "f",
    top: -3,
    art: [
      "..........aaaaaaaa..........", // -3
      "........aaaaaaaaaaaa........", // -2
      "......aahhaaaaaaaaaaaa......", // -1
      ".....aahaaaaaaaaaaaaaaa.....", // 0
      "....aaaaaaaaaaaaaaaaaaaa....", // 1
      "....aaaaaaaaaaaaaaaaaaaa....", // 2
      "...aaaaaaaaaaaaaaaaaaaaaa...", // 3
      "...aaaaaaaaaabbaaaaaaaaaa...", // 4
      "...aaaabsbsbsbbsbsbsbaaaa...", // 5
      "...aaabssbssbssbssbssbaaa...", // 6
      "...aaassssssssssssssssaaa...", // 7
      "...aaassssssssssssssssaaa...", // 8
      "...aaassssssssssssssssaaa...", // 9
      "...aaassssssssssssssssaaa...", // 10
      "...aaassssssssssssssssaaa...", // 11
      "...aaaassssssssssssssaaaa...", // 12
      "....aaaassssssssssssaaaa....", // 13
      ".....bbbbssssssssssbbbb.....", // 14
      "......BBBBssssssssBBBB......", // 15
    ],
  },
  {
    name: "外ハネボブ",
    lean: "f",
    top: -3,
    art: [
      "..........aaaaaaaa..........", // -3
      "........aaaaaaaaaaaa........", // -2
      "......aahhaaaaaaaaaaaa......", // -1
      ".....aahaaaaabbaaaaaaaa.....", // 0
      "....aaaaaaaabssbaaaaaaaa....", // 1
      "....aaaaaaabssssbaaaaaaa....", // 2
      "...aaaaaaabssssssbaaaaaaa...", // 3
      "...aaaaaabssssssssbaaaaaa...", // 4
      "...aaaaabssssssssssbaaaaa...", // 5
      "...aaaabssssssssssssbaaaa...", // 6
      "...aaabssssssssssssssbaaa...", // 7
      "...aaassssssssssssssssaaa...", // 8
      "...aaassssssssssssssssaaa...", // 9
      "...aaassssssssssssssssaaa...", // 10
      "...aaassssssssssssssssaaa...", // 11
      "..aaabssssssssssssssssbaaa..", // 12
      ".aaab..ssssssssssssss..baaa.", // 13
      ".ab.....ssssssssssss.....ba.", // 14
    ],
  },
];
