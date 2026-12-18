import "./ShelfTab.css";
import { foundBookTitle } from "./foundBooks";
import { GENRES, GENRE_COLORS, GENRE_NAMES, SERIES_TITLES, VOLUMES_PER_SERIES, genreOf } from "./text";
import type { LibraryState } from "./types";

interface Props {
  state: LibraryState;
}

const VOLUMES = Array.from({ length: VOLUMES_PER_SERIES }, (_, i) => i + 1);
const SERIES_PER_GENRE = 3;

/** 本棚。見つけた本と、集めたシリーズを飾る */
export function ShelfTab({ state }: Props) {
  const owned = new Set(state.shelf.map((v) => `${v.series}-${v.volume}`));
  // 新しい順
  const foundTitles = Array.from({ length: state.found_books }, (_, i) => foundBookTitle(state.found_books - i));

  return (
    <div className="library-shelf">
      <div className="library-shelf__case">
        <div className="library-shelf__top" />
        <div className="library-shelf__rows">
          <section className="library-shelf__row">
            <span className="library-shelf__label library-shelf__label--found">見つけた本 ・ 1冊ごとに速さ ×2</span>
            <div className="library-shelf__rail" tabIndex={0} role="group" aria-label="見つけた本の棚">
              <div className="library-shelf__track library-shelf__track--found">
                <div className="library-shelf__next">次の一冊</div>
                {foundTitles.map((title, i) => (
                  <div key={i} className="library-shelf__found">
                    <span className="library-shelf__found-mark" aria-hidden="true" />
                    <span className="library-shelf__found-title">{title}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>
          {GENRES.map((genre, g) => {
            const seriesIds = Array.from({ length: SERIES_PER_GENRE }, (_, i) => g * SERIES_PER_GENRE + i);
            const have = state.shelf.filter((v) => genreOf(v) === genre).length;
            return (
              <section key={genre} className="library-shelf__row">
                <span className="library-shelf__label" style={{ background: GENRE_COLORS[genre] }}>
                  {GENRE_NAMES[genre]} {have}/{SERIES_PER_GENRE * VOLUMES_PER_SERIES}
                </span>
                <div className="library-shelf__rail" tabIndex={0} role="group" aria-label={`${GENRE_NAMES[genre]}の棚`}>
                  <div className="library-shelf__track">
                    {seriesIds.map((series) => {
                      const count = VOLUMES.filter((v) => owned.has(`${series}-${v}`)).length;
                      const complete = count === VOLUMES_PER_SERIES;
                      return (
                        <div key={series} className="library-shelf__series">
                          <div className={`library-shelf__tag ${complete ? "library-shelf__tag--complete" : ""}`}>
                            <span>{SERIES_TITLES[series]}</span>
                            <span>{complete ? "速さ +20%" : `${count}/${VOLUMES_PER_SERIES}`}</span>
                          </div>
                          <div className="library-shelf__spines">
                            {VOLUMES.map((volume) => {
                              // 高さを少しずらして、並べた本らしく見せる
                              const height = 144 + ((volume * 2 + series) % 3) * 4;
                              return owned.has(`${series}-${volume}`) ? (
                                <div
                                  key={volume}
                                  className="library-shelf__spine"
                                  style={{ height, background: GENRE_COLORS[genre] }}
                                >
                                  <span className="library-shelf__spine-title">{SERIES_TITLES[series]}</span>
                                  <span className="library-shelf__spine-number">{volume}</span>
                                </div>
                              ) : (
                                <div key={volume} className="library-shelf__spine library-shelf__spine--empty" style={{ height }} />
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
