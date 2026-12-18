import "./FoundDialog.css";
import { foundBookTitle } from "./foundBooks";

interface Props {
  /** 何こめの書庫で見つけたか */
  library: number;
  onNext: () => void;
}

/** 目的の本を見つけたことの知らせ。次の書庫へ移るまで、どのタブでも画面を覆う */
export function FoundDialog({ library, onNext }: Props) {
  return (
    <div className="library-found">
      <div className="library-found__dialog" role="dialog" aria-label="本を見つけた">
        <div className="library-found__title">見つけた!</div>
        <div>探していた一冊が、第{library}書庫の奥にありました</div>
        <div className="library-found__book">
          <div>「{foundBookTitle(library)}」</div>
          <div>本棚に飾りました ・ 速さ ×2</div>
        </div>
        <button className="px-button library-found__next" onClick={onNext} autoFocus>
          次の書庫へ
        </button>
      </div>
    </div>
  );
}
