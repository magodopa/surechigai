import type { HairArt } from "./art";

/** 中くらいの長さの髪 */
export const MEDIUM_HAIRS: readonly HairArt[] = [
  {
    name: "マッシュ",
    lean: "m",
    top: -3,
    art: [
      "..........aaaaaaaa..........", // -3
      "........aaaaaaaaaaaa........", // -2
      "......aaahhaaaaaaaaaaa......", // -1
      ".....aaahaaaaaaaaaaaaaa.....", // 0
      "....aaaaaaaaaaaaaaaaaaaa....", // 1
      "....aaaaaaaaaaaaaaaaaaaa....", // 2
      "...aaaaaaaaaaaaaaaaaaaaaa...", // 3
      "...aaaaaaaaaaaaaaaaaaaaaa...", // 4
      "...aaaaaaaaaaaaaaaaaaaaaa...", // 5
      "...aaaababababbabababaaaa...", // 6
      "...aaassssssssssssssssaaa...", // 7
      "...aaassssssssssssssssaaa...", // 8
      "...baassssssssssssssssaab...", // 9
      "....bassssssssssssssssab....", // 10
      "....bbssssssssssssssssbb....", // 11
    ],
  },
  {
    name: "センターパート",
    lean: "m",
    top: -3,
    art: [
      ".........aaaaaaaaaa.........", // -3
      ".......aaaaaaaaaaaaaa.......", // -2
      "......ahhaaaabbaaaaaaa......", // -1
      ".....aahaaaabssbaaaaaaa.....", // 0
      ".....aaaaaaabssbaaaaaaa.....", // 1
      "....aaaaaaabssssbaaaaaaa....", // 2
      "....aaaaaabssssssbaaaaaa....", // 3
      "....aaaaabssssssssbaaaaa....", // 4
      "....aaaabssssssssssbaaaa....", // 5
      "....aaabssssssssssssbaaa....", // 6
      "....aabssssssssssssssbaa....", // 7
      "....aabssssssssssssssbaa....", // 8
      "....abssssssssssssssssba....", // 9
      ".....bssssssssssssssssb.....", // 10
    ],
  },
  {
    name: "マッシュウルフ",
    lean: "m",
    top: -3,
    art: [
      "..........aaaaaaaa..........", // -3
      "........aaaaaaaaaaaa........", // -2
      "......aahhaaaaaaaaaaaa......", // -1
      ".....aahaaaaaaaaaaaaaaa.....", // 0
      "....aaaaaaaaaaaaaaaaaaaa....", // 1
      "....aaaaaaaaaaaaaaaaaaaa....", // 2
      "....aaaaaaaaaaaaaaaaaaaa....", // 3
      "....aaaaaaaaaaaaaaaaaaaa....", // 4
      "....aaaababbabbabbabaaaa....", // 5
      "....aaabsbssssssssbsbaaa....", // 6
      "....aaassssssssssssssaaa....", // 7
      "....aaassssssssssssssaaa....", // 8
      "....aaassssssssssssssaaa....", // 9
      "....aaassssssssssssssaaa....", // 10
      "....aabssssssssssssssbaa....", // 11
      "....aabssssssssssssssbaa....", // 12
      "....aabssssssssssssssbaa....", // 13
      "....ab..ssssssssssss..ba....", // 14
    ],
  },
  {
    name: "ツイストパーマ",
    lean: "m",
    top: -4,
    art: [
      "..........a.aaaa.a..........", // -4
      "........aaabaaaabaaa........", // -3
      "......aabaaabaabaaabaa......", // -2
      ".....abaahabaaaabaaaaba.....", // -1
      ".....aabaaabaaaabaaabaa.....", // 0
      "....abaaabaaabbaaabaaaba....", // 1
      "....aaabaaabaaaabaaabaaa....", // 2
      "....abaabaabaaaabaabaaba....", // 3
      "....baabaabaabbaabaabaab....", // 4
      "....bbsbssbsbssbsbssbsbb....", // 5
      "....bbssssssssssssssssbb....", // 6
      ".....bssssssssssssssssb.....", // 7
      ".....bssssssssssssssssb.....", // 8
    ],
  },
  {
    name: "ニュアンスパーマ",
    lean: "n",
    top: -3,
    art: [
      ".........aaaaaaaaaa.........", // -3
      ".......aaaaaaaaaaaaaa.......", // -2
      "......ahhaaaaaaaaaaaaa......", // -1
      ".....ahaaaaaaaaaaaaaaaa.....", // 0
      "....aaaaaaaaaaaaaaaaaaaa....", // 1
      "....aaaabaaaabbaaaabaaaa....", // 2
      "...aaaabaaaabaabaaaabaaaa...", // 3
      "...aaabaaaabaaaabaaaabaaa...", // 4
      "...aabsaabsaabbaasbaasbaa...", // 5
      "...aabssbssbssssbssbssbaa...", // 6
      "...abaassssssssssssssaaba...", // 7
      "...baassssssssssssssssaab...", // 8
      "...abassssssssssssssssaba...", // 9
      "....bassssssssssssssssab....", // 10
    ],
  },
  {
    name: "ネオウルフ",
    lean: "n",
    top: -3,
    art: [
      "..........aaaaaaaa..........", // -3
      "........aaaaaaaaaaaa........", // -2
      "......aahhaaaaaaaaaaaa......", // -1
      ".....aahaaaaaaaaaaaaaaa.....", // 0
      "....aaaaaaaaaaaaaaaaaaaa....", // 1
      "....aaaaaaaaabbaaaaaaaaa....", // 2
      "....aaaaaaaabssbaaaaaaaa....", // 3
      "....aaaaaaabssssbaaaaaaa....", // 4
      "...aaaaabbbssssssbbbaaaaa...", // 5
      "...aaaabssssssssssssbaaaa...", // 6
      "...aaabssssssssssssssbaaa...", // 7
      "...aaabssssssssssssssbaaa...", // 8
      "...aaabssssssssssssssbaaa...", // 9
      "...aaabssssssssssssssbaaa...", // 10
      "...aaabssssssssssssssbaaa...", // 11
      "...aaabssssssssssssssbaaa...", // 12
      "...aaab.ssssssssssss.baaa...", // 13
      "...aab..ssssssssssss..baa...", // 14
      "...aAB....ssssssss....BAa...", // 15
      "...AB..................BA...", // 16
      "...B....................B...", // 17
    ],
  },
  {
    name: "ロン毛",
    lean: "m",
    top: -3,
    art: [
      "..........aaaaaaaa..........", // -3
      "........aaaaaaaaaaaa........", // -2
      "......aahhaaaaaaaaaaaa......", // -1
      ".....aahaaaaabbaaaaaaaa.....", // 0
      "....aaaaaaaabssbaaaaaaaa....", // 1
      "....aaaaaaabssssbaaaaaaa....", // 2
      "....aaaaaabssssssbaaaaaa....", // 3
      "...aaaaaabssssssssbaaaaaa...", // 4
      "...aaaaabssssssssssbaaaaa...", // 5
      "...aaaabssssssssssssbaaaa...", // 6
      "...aaabssssssssssssssbaaa...", // 7
      "...aaassssssssssssssssaaa...", // 8
      "...aaassssssssssssssssaaa...", // 9
      "...aaassssssssssssssssaaa...", // 10
      "...aaassssssssssssssssaaa...", // 11
      "...aaassssssssssssssssaaa...", // 12
      "...aaabssssssssssssssbaaa...", // 13
      "...aaabAssssssssssssAbaaa...", // 14
      "...aaabAAAssssssssAAAbaaa...", // 15
      "...aabAAAAAAAAAAAAAAAAbaa...", // 16
      "...abBAAAAAAAAAAAAAAAABba...", // 17
      "...b....................b...", // 18
    ],
  },
  {
    name: "マンバン",
    lean: "m",
    top: -5,
    art: [
      "...........aaaaaa...........", // -5
      "..........ahaaaaaa..........", // -4
      "..........aaabbaaa..........", // -3
      "...........bbbbbb...........", // -2
      "........aaaaaaaaaaaa........", // -1
      "......aahaaaabbaaaaaaa......", // 0
      ".....aahaabaaaaaabaaaaa.....", // 1
      ".....aaabaaabaabaaabaaa.....", // 2
      "....baabaaabssssbaaabaab....", // 3
      "....bbabssssssssssssbabb....", // 4
      "....bbssssssssssssssssbb....", // 5
      "....bbssssssssssssssssbb....", // 6
      ".....bssssssssssssssssb.....", // 7
    ],
  },
  {
    name: "メンズハーフアップ",
    lean: "m",
    top: -3,
    art: [
      "...........aaaaaa...........", // -3
      "..........bbbbbbbb..........", // -2
      "........aaaaaaaaaaaa........", // -1
      "......aahhaaaaaaaaaaaa......", // 0
      ".....aahaabaaaaaabaaaaa.....", // 1
      ".....aabaaaabaabaaaabaa.....", // 2
      "....aabaaabssssssbaaabaa....", // 3
      "....aaabssssssssssssbaaa....", // 4
      "...aaabssssssssssssssbaaa...", // 5
      "...aaabssssssssssssssbaaa...", // 6
      "...aaassssssssssssssssaaa...", // 7
      "...aaassssssssssssssssaaa...", // 8
      "...aaassssssssssssssssaaa...", // 9
      "...aaassssssssssssssssaaa...", // 10
      "...aaassssssssssssssssaaa...", // 11
      "...aaassssssssssssssssaaa...", // 12
      "...aab.ssssssssssssss.baa...", // 13
      "...aab..ssssssssssss..baa...", // 14
      "...ab.....ssssssss.....ba...", // 15
      "...b....................b...", // 16
    ],
  },
];
