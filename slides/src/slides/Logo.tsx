import { LOGOS, type Logo as LogoName } from "./logos";

export function Logo({ name }: { name: LogoName }) {
  return (
    <svg className="logo" viewBox="0 0 24 24" shapeRendering="crispEdges" aria-hidden="true">
      {LOGOS[name].map(([x, y, w, fill]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={w} height={1} fill={fill} />
      ))}
    </svg>
  );
}
