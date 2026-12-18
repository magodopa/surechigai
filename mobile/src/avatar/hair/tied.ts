import type { HairArt } from "./art";

/** むすんだ髪 */
export const TIED_HAIRS: readonly HairArt[] = [
  {
    name: "高めツインテール",
    lean: "f",
    top: -3,
    art: [
      "..........aaaaaaaa..........", // -3
      "........aaaaaaaaaaaa........", // -2
      "......aahhaaaaaaaaaaaa......", // -1
      ".aa..aahaaaaaaaaaaaaaaa..aa.", // 0
      "aaaabaaaaaaaaaaaaaaaaaabaaaa", // 1
      "aaabbaaaaaaaaaaaaaaaaaabbaaa", // 2
      "aaa.aaaaaaaaaaaaaaaaaaaa.aaa", // 3
      "aaa.aaaaaaaaaaaaaaaaaaaa.aaa", // 4
      "aah.aaaaaaaaaaaaaaaaaaaa.aaa", // 5
      "aaa.aaaaaaaaaaaaaaaaaaaa.aaa", // 6
      "aaa.aassssssssssssssssaa.aaa", // 7
      "aaa.aassssssssssssssssaa.aaa", // 8
      "aaa.abssssssssssssssssba.aaa", // 9
      ".aaa.bssssssssssssssssb.aaa.", // 10
      ".aaa..ssssssssssssssss..aaa.", // 11
      ".aaa..ssssssssssssssss..aaa.", // 12
      ".aab...ssssssssssssss...baa.", // 13
      ".aab....ssssssssssss....baa.", // 14
      "..aa......ssssssss......aa..", // 15
      "..ab....................ba..", // 16
      "..ab....................ba..", // 17
      "..b......................b..", // 18
    ],
  },
  {
    name: "ハーフツイン",
    lean: "f",
    top: -3,
    art: [
      "..........aaaaaaaa..........", // -3
      "...a....aaaaaaaaaaaa....a...", // -2
      "..aab.aahhaaaaaaaaaaaa.baa..", // -1
      "..aabbahaaaaaaaaaaaaaabbaa..", // 0
      "...abbaaaaaaaaaaaaaaaabba...", // 1
      "....baaaaaaaaaaaaaaaaaab....", // 2
      "...aaaaaaaaaaaaaaaaaaaaaa...", // 3
      "...aaaaaaaaaaaaaaaaaaaaaa...", // 4
      "...aaaaaaaaaaaaaaaaaaaaaa...", // 5
      "...aaaaaaaaaaaaaaaaaaaaaa...", // 6
      "...aaassssssssssssssssaaa...", // 7
      "...aaassssssssssssssssaaa...", // 8
      "...aaassssssssssssssssaaa...", // 9
      "...aaassssssssssssssssaaa...", // 10
      "...aaassssssssssssssssaaa...", // 11
      "...aaassssssssssssssssaaa...", // 12
      "...aaabssssssssssssssbaaa...", // 13
      "..AaaabAssssssssssssAbaaaA..", // 14
      "..AaaabAAAssssssssAAAbaaaA..", // 15
      "..BaaabAAAAAAAAAAAAAAbaaaB..", // 16
      "..Baaab..............baaaB..", // 17
      "..Baaab..............baaaB..", // 18
      "..Baaab..............baaaB..", // 19
      "..Baaab..............baaaB..", // 20
      "..Baaab..............baaaB..", // 21
      "..Baaab..............baaaB..", // 22
      "..BBaab..............baaBB..", // 23
      "...Bab................baB...", // 24
      "....b..................b....", // 25
    ],
  },
  {
    name: "高めポニー",
    lean: "f",
    top: -4,
    art: [
      ".....................AAA....", // -4
      "..........aaaaaaaa..AAAAA...", // -3
      "........aaaaaaaaaaaaAAHAAA..", // -2
      "......aahhaaaaaaaahhaaBAAAA.", // -1
      ".....aahaaaaaaaaaaaahaaBAAA.", // 0
      ".....aaaaaaaaaaaaaaaaaa.AAA.", // 1
      ".....aaaaaaaabbaaaaaaaa.AAA.", // 2
      "....aaaaaabssssssbaaaaaaBAA.", // 3
      "....aaaabssssssssssbaaaaBAA.", // 4
      "....aabssssssssssssssbaaBAA.", // 5
      "....aassssssssssssssssaaAAA.", // 6
      "....aassssssssssssssssaaAAA.", // 7
      ".....bssssssssssssssssb.AAA.", // 8
      "........................AAA.", // 9
      "........................AAA.", // 10
      ".........................AA.", // 11
      ".........................AA.", // 12
      ".........................AB.", // 13
      ".........................B..", // 14
    ],
  },
  {
    name: "スリークポニー",
    lean: "n",
    top: -4,
    art: [
      ".....................AAA....", // -4
      "..........aaaaaaaa..AAAAA...", // -3
      "........aaaaaaaaaaaaAAHAAA..", // -2
      "......ahhaaaabbaaaahhaBAAAA.", // -1
      ".....ahaaaabaaaabaaaahaBAAA.", // 0
      ".....aaaabaaaaaaaabaaaa.AAA.", // 1
      ".....abbssssssssssssbba.AAA.", // 2
      "....abssssssssssssssssbaBAA.", // 3
      "....bbssssssssssssssssbbBAA.", // 4
      "....bbssssssssssssssssbbBAA.", // 5
      ".....bssssssssssssssssb.AAA.", // 6
      "........................AAA.", // 7
      "........................AAA.", // 8
      "........................AAA.", // 9
      "........................AAA.", // 10
      ".........................AA.", // 11
      ".........................AA.", // 12
      ".........................AB.", // 13
      ".........................AA.", // 14
      ".........................AA.", // 15
      ".........................AB.", // 16
      ".........................B..", // 17
    ],
  },
  {
    name: "ローポニー",
    lean: "n",
    top: -3,
    art: [
      "..........aaaaaaaa..........", // -3
      "........aaaaaaaaaaaa........", // -2
      "......aahhaaaaaaaahhaa......", // -1
      ".....aahaaaaabbaaaaahaa.....", // 0
      ".....aaaaaaabssbaaaaaaa.....", // 1
      "....aaaaaabssssssbaaaaaa....", // 2
      "....aaaaabssssssssbaaaaa....", // 3
      "....aaaabssssssssssbaaaa....", // 4
      "....aaabssssssssssssbaaa....", // 5
      "....aabssssssssssssssbaa....", // 6
      "....aassssssssssssssssaa....", // 7
      "....aassssssssssssssssaa....", // 8
      "....aassssssssssssssssaa....", // 9
      ".....bssssssssssssssssb.....", // 10
      "............................", // 11
      "............................", // 12
      ".....................bb.....", // 13
      ".....................bba....", // 14
      ".....................aaab...", // 15
      ".....................aaab...", // 16
      ".....................aaab...", // 17
      ".....................aaab...", // 18
      ".....................aaab...", // 19
      ".....................aaab...", // 20
      "......................aab...", // 21
      "......................ab....", // 22
      "......................b.....", // 23
    ],
  },
  {
    name: "おだんご",
    lean: "f",
    top: -5,
    art: [
      "...........aaaaaa...........", // -5
      "..........ahaaaaaa..........", // -4
      "...........bbbbbb...........", // -3
      "........aaaaaaaaaaaa........", // -2
      "......aahaaaaaaaaaaaaa......", // -1
      ".....aahaaaaaaaaaaaaaaa.....", // 0
      ".....aaaaaaaaaaaaaaaaaa.....", // 1
      ".....aaaaaaaabbaaaaaaaa.....", // 2
      "....aaaaaaabssssbaaaaaaa....", // 3
      "....aaaaabssssssssbaaaaa....", // 4
      "....aabssssssssssssssbaa....", // 5
      "....aassssssssssssssssaa....", // 6
      "....abssssssssssssssssba....", // 7
      ".....bssssssssssssssssb.....", // 8
      "......bssssssssssssssb......", // 9
    ],
  },
  {
    name: "ミニおだんご2つ",
    lean: "f",
    top: -4,
    art: [
      ".....aaa............aaa.....", // -4
      "....ahaaa..........aaaaa....", // -3
      "....aaaab.aaaaaaaa.baaaa....", // -2
      "....bbbaaaaaaaaaaaaaabbb....", // -1
      ".....aahaaaaaaaaaaaaaaa.....", // 0
      ".....aaaaaaaaaaaaaaaaaa.....", // 1
      "....aaaaaaaaaaaaaaaaaaaa....", // 2
      "....aaaaaaaaaaaaaaaaaaaa....", // 3
      "....aaaaaaaaaaaaaaaaaaaa....", // 4
      "....aaaaabababbababaaaaa....", // 5
      "....aabssssssssssssssbaa....", // 6
      "....aassssssssssssssssaa....", // 7
      "....aassssssssssssssssaa....", // 8
      "....abssssssssssssssssba....", // 9
      ".....bssssssssssssssssb.....", // 10
    ],
  },
  {
    name: "ハーフアップおだんご",
    lean: "f",
    top: -5,
    art: [
      "...........aaaaaa...........", // -5
      "..........aaaaaaaa..........", // -4
      "...........bbbbbb...........", // -3
      "........aaaaaaaaaaaa........", // -2
      "......aahhaaaaaaaaaaaa......", // -1
      ".....aahaaaaaaaaaaaaaaa.....", // 0
      "....aaaaaaaaaaaaaaaaaaaa....", // 1
      "....aaaaaaaaaaaaaaaaaaaa....", // 2
      "...aaaaaaaaaaaaaaaaaaaaaa...", // 3
      "...aaaaababaabbaababaaaaa...", // 4
      "...aaabsasbsassasbsasbaaa...", // 5
      "...aaabsasssassasssasbaaa...", // 6
      "...aaassssssssssssssssaaa...", // 7
      "...aaassssssssssssssssaaa...", // 8
      "...aaassssssssssssssssaaa...", // 9
      "...aaassssssssssssssssaaa...", // 10
      "...aaassssssssssssssssaaa...", // 11
      "...aaassssssssssssssssaaa...", // 12
      "...aaabssssssssssssssbaaa...", // 13
      "..AaaabAssssssssssssAbaaaA..", // 14
      "..AaaabAAAssssssssAAAbaaaA..", // 15
      "..BaaabAAAAAAAAAAAAAAbaaaB..", // 16
      "..Baaab..............baaaB..", // 17
      "..Baaab..............baaaB..", // 18
      "..Baaab..............baaaB..", // 19
      "..Baaab..............baaaB..", // 20
      "..Baaab..............baaaB..", // 21
      "..Baaab..............baaaB..", // 22
      "..BBaab..............baaBB..", // 23
      "...Bab................baB...", // 24
      "....b..................b....", // 25
    ],
  },
  {
    name: "ローシニヨン",
    lean: "f",
    top: -3,
    art: [
      "..........aaaaaaaa..........", // -3
      "........aaaaaaaaaaaa........", // -2
      "......aahhaaaaaaaahhaa......", // -1
      ".....aahaaaaabbaaaaahaa.....", // 0
      ".....aaaaaaabssbaaaaaaa.....", // 1
      "....aaaaaabssssssbaaaaaa....", // 2
      "....aaaaabssssssssbaaaaa....", // 3
      "....aaaabssssssssssbaaaa....", // 4
      "....aaabssssssssssssbaaa....", // 5
      "....aabssssssssssssssbaa....", // 6
      "....aassssssssssssssssaa....", // 7
      "....aassssssssssssssssaa....", // 8
      "....aassssssssssssssssaa....", // 9
      ".....bssssssssssssssssb.....", // 10
      "............................", // 11
      "............................", // 12
      "......................AAA...", // 13
      ".....................AHAA...", // 14
      ".....................AAAA...", // 15
      "......................BB....", // 16
    ],
  },
  {
    name: "みつあみおさげ",
    lean: "f",
    top: -3,
    art: [
      "..........aaaaaaaa..........", // -3
      "........aaaaaaaaaaaa........", // -2
      "......aahhaaaaaaaaaaaa......", // -1
      ".....aahaaaaabbaaaaaaaa.....", // 0
      ".....aaaaaaabssbaaaaaaa.....", // 1
      "....aaaaaabssssssbaaaaaa....", // 2
      "....aaaaabssssssssbaaaaa....", // 3
      "....aaaabssssssssssbaaaa....", // 4
      "....aaabssssssssssssbaaa....", // 5
      "....aabssssssssssssssbaa....", // 6
      "....aassssssssssssssssaa....", // 7
      "....aassssssssssssssssaa....", // 8
      "....aassssssssssssssssaa....", // 9
      "....aassssssssssssssssaa....", // 10
      "...aabssssssssssssssssbaa...", // 11
      "...baassssssssssssssssaab...", // 12
      "...aab.ssssssssssssss.baa...", // 13
      "...baa..ssssssssssss..aab...", // 14
      "...aab....ssssssss....baa...", // 15
      "...baa................aab...", // 16
      "...aab................baa...", // 17
      "...baa................aab...", // 18
      "...aab................baa...", // 19
      "...baa................aab...", // 20
      "....b..................b....", // 21
      "...aaa................aaa...", // 22
      "...a.a................a.a...", // 23
    ],
  },
  {
    name: "サイド一本みつあみ",
    lean: "f",
    top: -3,
    art: [
      "..........aaaaaaaa..........", // -3
      "........aaaaaaaaaaaa........", // -2
      "......aahhaaaaaaaahhaa......", // -1
      ".....aahaaaaabbaaaaahaa.....", // 0
      ".....aaaaaaabssbaaaaaaa.....", // 1
      "....aaaaaabssssssbaaaaaa....", // 2
      "....aaaaabssssssssbaaaaa....", // 3
      "....aaaabssssssssssbaaaa....", // 4
      "....aaabssssssssssssbaaa....", // 5
      "....aabssssssssssssssbaa....", // 6
      "....aassssssssssssssssaa....", // 7
      "....aassssssssssssssssaa....", // 8
      "....aassssssssssssssssaa....", // 9
      ".....bssssssssssssssssb.....", // 10
      "......................aa....", // 11
      "......................aab...", // 12
      ".....................aab....", // 13
      ".....................baa....", // 14
      ".....................aab....", // 15
      ".....................baa....", // 16
      ".....................aab....", // 17
      ".....................baa....", // 18
      ".....................aab....", // 19
      ".....................baa....", // 20
      ".....................aab....", // 21
      "......................b.....", // 22
      ".....................aaa....", // 23
      ".....................a.a....", // 24
    ],
  },
];
