import type { HairArt } from "./art";

/** くせ毛と、あんだ髪 */
export const TEXTURED_HAIRS: readonly HairArt[] = [
  {
    name: "アフロ",
    lean: "n",
    top: -5,
    art: [
      "........aabaaaaaabaa........", // -5
      "......aaaaabaaaabaaaaa......", // -4
      "....aabaahaabaabaaaaabaa....", // -3
      "...aaaahhaaaaaaaaaaaaaaaa...", // -2
      "..abaahaaabaaaaaabaaaaaaba..", // -1
      ".aaaaaaabaaabaabaaabaaaaaaa.", // 0
      ".aabaaaaaaabaaaabaaaaaaabaa.", // 1
      ".aaaabaaabaaaaaaaabaaabaaaa.", // 2
      ".abaaaaaaaaaabbaaaaaaaaaaba.", // 3
      ".aaaaabaabssssssssbaabaaaaa.", // 4
      ".aaabaabssssssssssssbaabaaa.", // 5
      ".abaaaabssssssssssssbaaaaba.", // 6
      ".aaaaabssssssssssssssbaaaaa.", // 7
      ".aabaaassssssssssssssaaabaa.", // 8
      "..aaaabssssssssssssssbaaaa..", // 9
      "...aaabssssssssssssssbaaa...", // 10
      "....aabssssssssssssssbaa....", // 11
      ".....bssssssssssssssssb.....", // 12
    ],
  },
  {
    name: "ハイトップ",
    lean: "m",
    top: -4,
    art: [
      ".......aaaaaaaaaaaaaa.......", // -4
      "......aabaaabaabaaabaa......", // -3
      "......abaahbaaaabaaaba......", // -2
      "......aaabaaabbaaabaaa......", // -1
      "......abaaabaaaabaaaba......", // 0
      "......aaaabaaaaaabaaaa......", // 1
      "......baaaaaaaaaaaaaab......", // 2
      "......bbbssssssssssbbb......", // 3
      "......bbssssssssssssbb......", // 4
      ".....bbssssssssssssssbb.....", // 5
      ".....bssssssssssssssssb.....", // 6
      ".....bssssssssssssssssb.....", // 7
    ],
  },
  {
    name: "ドレッド",
    lean: "n",
    top: -3,
    art: [
      "..........abaaaaba..........", // -3
      "........aabaabbaabaa........", // -2
      "......aabaabaaaabaabaa......", // -1
      ".....abaabaabaabaabaaba.....", // 0
      "....aabaabaabaabaabaabaa....", // 1
      "....abaabaabaaaabaabaaba....", // 2
      "...aabaabaabaaaabaabaabaa...", // 3
      "...abababssssssssssbababa...", // 4
      "..abababssssssssssssbababa..", // 5
      "..ababassssssssssssssababa..", // 6
      "..ababassssssssssssssababa..", // 7
      "..ababassssssssssssssababa..", // 8
      "..ababassssssssssssssababa..", // 9
      "..ababassssssssssssssababa..", // 10
      "..ababassssssssssssssababa..", // 11
      "..ababassssssssssssssababa..", // 12
      "..ababassssssssssssssababa..", // 13
      "..ababaAssssssssssssAababa..", // 14
      "..ababaAAAssssssssAAAababa..", // 15
      "..ababaAAAAAAAAAAAAAAababa..", // 16
      "..ababa..............ababa..", // 17
      "..ababa..............ababa..", // 18
      "..ababa..............ababa..", // 19
      "..ababa..............ababa..", // 20
      "..ab.ba..............ab.ba..", // 21
      "..a...a..............a...a..", // 22
    ],
  },
  {
    name: "コーンロウ",
    lean: "n",
    top: -1,
    art: [
      "..........ababbaba..........", // -1
      "........abababbababa........", // 0
      ".......babababbababab.......", // 1
      "......ababababbabababa......", // 2
      "......abassssssssssaba......", // 3
      ".....abassssssssssssaba.....", // 4
      ".....bssssssssssssssssb.....", // 5
      ".....bssssssssssssssssb.....", // 6
    ],
  },
  {
    name: "ボックスブレイド",
    lean: "n",
    top: -3,
    art: [
      "..........aaaaaaaa..........", // -3
      "........aaaaabbaaaaa........", // -2
      "......aahhaaabbaaaaaaa......", // -1
      ".....aahaaaabssbaaaaaaa.....", // 0
      "....aaaaaaabssssbaaaaaaa....", // 1
      "....aaaaaabssssssbaaaaaa....", // 2
      "...aaaaaabssssssssbaaaaaa...", // 3
      "...aaaaabssssssssssbaaaaa...", // 4
      "..aabaassssssssssssssaabaa..", // 5
      "..abaabssssssssssssssbaaba..", // 6
      "..aabaassssssssssssssaabaa..", // 7
      "..abaabssssssssssssssbaaba..", // 8
      "..aabaassssssssssssssaabaa..", // 9
      "..abaabssssssssssssssbaaba..", // 10
      "..aabaassssssssssssssaabaa..", // 11
      "..abaabssssssssssssssbaaba..", // 12
      "..aabaassssssssssssssaabaa..", // 13
      "..abaabAssssssssssssAbaaba..", // 14
      "..aabaaAAAssssssssAAAaabaa..", // 15
      "..abaabAAAAAAAAAAAAAAbaaba..", // 16
      "..aabaa..............aabaa..", // 17
      "..abaab..............baaba..", // 18
      "..aabaa..............aabaa..", // 19
      "..abaab..............baaba..", // 20
      "..aabaa..............aabaa..", // 21
      "..abaab..............baaba..", // 22
      "..aabaa..............aabaa..", // 23
      "..b.b.b..............b.b.b..", // 24
    ],
  },
  {
    name: "アフロパフ",
    lean: "f",
    top: -5,
    art: [
      ".....aaaa..........aaaa.....", // -5
      "....aahaaa........aaaaaa....", // -4
      "....aaaaaa..aaaa..aaaaaa....", // -3
      "....aaaaab.aaaaaa.baaaaa....", // -2
      ".....bbbb.aaaaaaaa.bbbb.....", // -1
      "........aaaaaaaaaaaa........", // 0
      "......aaaaaaaaaaaaaaaa......", // 1
      ".....aaaaaaaaaaaaaaaaaa.....", // 2
      "....aabbbssssssssssbbbaa....", // 3
      "....bbssssssssssssssssbb....", // 4
      ".....bssssssssssssssssb.....", // 5
    ],
  },
  {
    name: "カーリーロング",
    lean: "n",
    top: -3,
    art: [
      "........aabaaaaaabaa........", // -3
      "......aabaahaaaaaaabaa......", // -2
      ".....aahaabaaaaaabaaaaa.....", // -1
      "....abaahaaabaabaaaaaaba....", // 0
      "...aaabaaaabaaaabaaaabaaa...", // 1
      "...abaaaaabaaaaaabaaaaaba...", // 2
      "..aabaaabaaaabbaaaabaaabaa..", // 3
      "..abaaabaabassssabaabaaaba..", // 4
      "..aaababsbssssssssbsbabaaa..", // 5
      ".aabaabssssssssssssssbaabaa.", // 6
      ".abaaabssssssssssssssbaaaba.", // 7
      ".aabaassssssssssssssssaabaa.", // 8
      "abaabassssssssssssssssabaaba", // 9
      ".aabaassssssssssssssssaabaa.", // 10
      "abaabassssssssssssssssabaaba", // 11
      ".abaabssssssssssssssssbaaba.", // 12
      "aabaab.ssssssssssssss.baabaa", // 13
      ".abaab..ssssssssssss..baaba.", // 14
      "aabaabAAAAssssssssAAAAbaabaa", // 15
      ".abaabAAAAAAAAAAAAAAAAbaaba.", // 16
      "aabaab................baabaa", // 17
      ".abaab................baaba.", // 18
      "aabab..................babaa", // 19
      ".abab..................baba.", // 20
      "..ab....................ba..", // 21
    ],
  },
];
