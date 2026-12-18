import type { HairArt } from "./art";

/** みじかい髪 */
export const SHORT_HAIRS: readonly HairArt[] = [
  {
    name: "ぼうず",
    lean: "n",
    top: 0,
    art: [
    ],
  },
  {
    name: "ショート",
    lean: "n",
    top: -2,
    art: [
      ".........aaaaaaaaaa.........", // -2
      ".......aahhaaaaaaaaaa.......", // -1
      "......ahaaaaaaaaaaaaaa......", // 0
      ".....aaaaaaaaaaaaaaaaaa.....", // 1
      ".....aaaaaaaaaaaaaaaaaa.....", // 2
      "....aaaaaaaaaaaaaaaaaaaa....", // 3
      "....aaaaaabaaaaaabaaaaaa....", // 4
      "....aaabssbaabsbsssbaaaa....", // 5
      "....aabsssssssssssssbaaa....", // 6
      "....aassssssssssssssssaa....", // 7
      "....aassssssssssssssssaa....", // 8
      ".....bssssssssssssssssb.....", // 9
    ],
  },
  {
    name: "バズカット",
    lean: "m",
    top: -1,
    art: [
      "..........bbbbbbbb..........", // -1
      "........bbbbbbbbbbbb........", // 0
      ".......bbabbbbbbbbabb.......", // 1
      "......bbbbbabbbbabbbbb......", // 2
      "......bbbbbssssssbbbbb......", // 3
      "......bbssssssssssssbb......", // 4
      ".....bbssssssssssssssbb.....", // 5
      ".....bssssssssssssssssb.....", // 6
      ".....bssssssssssssssssb.....", // 7
    ],
  },
  {
    name: "ツーブロック",
    lean: "m",
    top: -3,
    art: [
      ".........aaaaaaaaa..........", // -3
      ".......ahhaaaaaaaaaaa.......", // -2
      "......ahaaaaaaaaaaaaaa......", // -1
      ".....aaaaaaaaaaaaaaaaaa.....", // 0
      ".....aaaaaaaaaaaaaaaaaab....", // 1
      "....bbaaaaaaaaaaaaabbbbb....", // 2
      "....bbaaaaaaaaaabbssssbb....", // 3
      "....bbsaaaaaabsssssssssb....", // 4
      "....bbssbaaabssssssssssb....", // 5
      "....bbssssssssssssssssbb....", // 6
      "....bbssssssssssssssssbb....", // 7
      ".....bssssssssssssssssb.....", // 8
    ],
  },
  {
    name: "フェード",
    lean: "m",
    top: -3,
    art: [
      "..........aaaaaaaa..........", // -3
      "........aaaaaaaaaaaa........", // -2
      ".......ahhaaaaaaaaaaa.......", // -1
      "......aahaaaaaaaaaaaaa......", // 0
      "......aaaaaaaaaaaaaaaa......", // 1
      "......baaaaaaaaaaaaaab......", // 2
      "......bbaaaaabbaaaaabb......", // 3
      "......bbbbssssssssbbbb......", // 4
      "......bbssssssssssssbb......", // 5
      ".....bbssssssssssssssbb.....", // 6
      ".....bssssssssssssssssb.....", // 7
      ".....bssssssssssssssssb.....", // 8
    ],
  },
  {
    name: "クロップ",
    lean: "m",
    top: -2,
    art: [
      ".........aaaaaaaaaa.........", // -2
      ".......aaaaaaaaaaaaaa.......", // -1
      "......ahhaaaaaaaaaaaaa......", // 0
      ".....bahaaaaaaaaaaaaaab.....", // 1
      ".....bbaaaaaaaaaaaaaabb.....", // 2
      ".....bbaaabaaaaaabaaabb.....", // 3
      ".....bbabaababbabaababb.....", // 4
      ".....bbsbssbssssbssbsbb.....", // 5
      ".....bssssssssssssssssb.....", // 6
      ".....bssssssssssssssssb.....", // 7
    ],
  },
  {
    name: "アップバング",
    lean: "m",
    top: -4,
    art: [
      "..........aaa...............", // -4
      "........aaaaaaaa............", // -3
      ".......aahhaaaaaaa..........", // -2
      "......aahaaaaaaaaaa.........", // -1
      "......aaaaaaaaaaaaaa........", // 0
      ".....aaaaaaaaaaaaaaaa.......", // 1
      ".....aaaaaabsbbaaaaaa.......", // 2
      "....baaabsssssssbaaaaa......", // 3
      "....bbabsssssssssssbab......", // 4
      "....bbssssssssssssssbb......", // 5
      "....bbssssssssssssssbb......", // 6
      ".....bssssssssssssssb.......", // 7
    ],
  },
  {
    name: "ソフトモヒカン",
    lean: "m",
    top: -4,
    art: [
      ".............aa.............", // -4
      "...........aaaaaa...........", // -3
      "..........aaaaaaaa..........", // -2
      ".........ahaaaaaaaa.........", // -1
      ".......bbhaaaaaaaaabb.......", // 0
      "......bbaaaaaaaaaaaabb......", // 1
      "......bbaaaaaaaaaaaabb......", // 2
      "......bbbaaaabbaaaabbb......", // 3
      "......bbbbsabssbasbbbb......", // 4
      ".....bbssssssssssssssbb.....", // 5
      ".....bssssssssssssssssb.....", // 6
      ".....bssssssssssssssssb.....", // 7
    ],
  },
  {
    name: "ツンツン",
    lean: "m",
    top: -5,
    art: [
      ".......a....a...............", // -5
      ".......aa..aa..a....a.......", // -4
      ".......aaa.aaaaaa..aa.......", // -3
      "....a..ahhaaaaaaaaaaa..a....", // -2
      "....aa.ahaaaaaaaaaaaa.aa....", // -1
      ".....aaaaaaaaaaaaaaaaaa.....", // 0
      ".....aaaaaaaaaaaaaaaaaa.....", // 1
      "....aaaaaaaaaaaaaaaaaaaa....", // 2
      "....aaaaaaaaaaaaaaaaaaaa....", // 3
      "....aabaabsaabaasbaaabaa....", // 4
      "....aassbsssbssbsssbssaa....", // 5
      "....aassssssssssssssssaa....", // 6
      ".....bssssssssssssssssb.....", // 7
    ],
  },
  {
    name: "オールバック",
    lean: "m",
    top: -3,
    art: [
      "..........aaaaaaaa..........", // -3
      "........aaaaaaaaaaaa........", // -2
      "......aahhaaaaaaaaaaaa......", // -1
      ".....aahaaabaaaabaaaaaa.....", // 0
      ".....aaaaabaaaaaabaaaaa.....", // 1
      ".....baaabaaabbaaabaaab.....", // 2
      "....bbaabaabssssbaabaabb....", // 3
      "....bbabssssssssssssbabb....", // 4
      "....bbssssssssssssssssbb....", // 5
      "....bbssssssssssssssssbb....", // 6
      ".....bssssssssssssssssb.....", // 7
      ".....bssssssssssssssssb.....", // 8
    ],
  },
  {
    name: "七三",
    lean: "m",
    top: -3,
    art: [
      ".........aaaaaaaaa..........", // -3
      ".......aaaaaaaaaaaaaa.......", // -2
      "......aahhaaabaaaaaaaa......", // -1
      ".....aahaaaabsbaaaaaaaa.....", // 0
      ".....aaaaaabsssbaaaaaaa.....", // 1
      "....aaaaaabssssssbaaaaaa....", // 2
      "....aaaaabsssssssssbaaaa....", // 3
      "....aaabssssssssssssbaaa....", // 4
      "....aabssssssssssssssbaa....", // 5
      "....aassssssssssssssssaa....", // 6
      "....aassssssssssssssssaa....", // 7
      ".....bssssssssssssssssb.....", // 8
    ],
  },
];
