export interface Spot {
  id: string;
  far: [x: number, y: number];
  near: [x: number, y: number];
}

/** id はアバターの見た目の元になる。far は課題のページ、near は解決のページでの位置 */
export const PEOPLE: Spot[] = [
  { id: "yume", far: [260, 640], near: [300, 830] },
  { id: "taro", far: [620, 860], near: [520, 780] },
  { id: "hanako", far: [980, 600], near: [740, 840] },
  { id: "alex", far: [1340, 840], near: [960, 770] },
  { id: "misaki", far: [1660, 620], near: [1180, 840] },
  { id: "ken", far: [440, 460], near: [1400, 780] },
  { id: "sakura", far: [1200, 470], near: [1620, 840] },
  { id: "riku", far: [1760, 900], near: [860, 640] },
];
