import type { CSSProperties } from "react";

/** 1文字 = 1ドット。"." は透明。色は palette で文字ごとに決める */
export type Bitmap = readonly string[];
export type Palette = Readonly<Record<string, string>>;

/** 輪郭線や目に使う、いちばん濃い色 */
export const INK = "#3A2A5C";

interface Props {
  bitmap: Bitmap;
  palette: Palette;
  /** 1ドットの大きさ(px)。省略すると親の幅に合わせて伸びる */
  scale?: number;
  className?: string;
  style?: CSSProperties;
  title?: string;
}

/** ドット絵を SVG の四角の集まりとして描く。拡大してもにじまない */
export function Sprite({ bitmap, palette, scale, className, style, title }: Props) {
  const height = bitmap.length;
  const width = Math.max(...bitmap.map((row) => row.length));
  const rects = [];
  for (let y = 0; y < height; y++) {
    const row = bitmap[y];
    // 同じ色が横に続く分は1つの四角にまとめる
    for (let x = 0; x < row.length; ) {
      const ch = row[x];
      let run = 1;
      while (row[x + run] === ch) run++;
      const fill = palette[ch];
      if (ch !== "." && fill) rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={run} height={1} fill={fill} />);
      x += run;
    }
  }
  return (
    <svg
      className={className}
      style={style}
      viewBox={`0 0 ${width} ${height}`}
      width={scale ? width * scale : undefined}
      height={scale ? height * scale : undefined}
      shapeRendering="crispEdges"
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      {rects}
    </svg>
  );
}
