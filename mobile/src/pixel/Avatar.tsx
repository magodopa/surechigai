import { avatarFor } from "./avatarSprite";
import { Sprite } from "./Sprite";

interface Props {
  publicKey: string;
  scale?: number;
  /** ゆらゆら動かす */
  bob?: boolean;
  className?: string;
}

export function Avatar({ publicKey, scale = 3, bob = false, className = "" }: Props) {
  const { bitmap, palette } = avatarFor(publicKey);
  return (
    <Sprite
      bitmap={bitmap}
      palette={palette}
      scale={scale}
      className={`avatar ${bob ? "avatar--bob" : ""} ${className}`}
    />
  );
}
