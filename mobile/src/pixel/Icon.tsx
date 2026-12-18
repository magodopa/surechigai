import { ICON_PALETTE, ICONS, type IconName } from "./icons";
import { Sprite } from "./Sprite";

export function Icon({ name, scale = 2, className }: { name: IconName; scale?: number; className?: string }) {
  return <Sprite bitmap={ICONS[name]} palette={ICON_PALETTE} scale={scale} className={className} />;
}
