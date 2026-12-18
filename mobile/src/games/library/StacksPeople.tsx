import "./StacksPeople.css";
import { type CSSProperties, memo } from "react";
import type { Crowd, Person } from "./crowd";
import { PERSON_HEIGHT, PERSON_WIDTH, personImage } from "./person";

const PersonView = memo(function PersonView({ person, scale }: { person: Person; scale: number }) {
  const { id, place, x, step, delaySecs, books, bubble } = person;
  const pose = place !== "floor" ? "read" : books.length > 0 ? "carry" : "front";
  return (
    <div
      className={`library-people__person library-people__person--${place}`}
      style={{ "--x": x, "--step": step, animationDelay: `${delaySecs}s` } as CSSProperties}
    >
      {bubble && (
        <span className="library-people__bubble">
          <span>
            ?<br />…<br />!
          </span>
        </span>
      )}
      <img src={personImage(id, pose, books)} width={PERSON_WIDTH * scale} height={PERSON_HEIGHT * scale} alt="" />
    </div>
  );
});

interface Props {
  crowd: Crowd;
}

/** はしごと、棚のまわりにいる人。棚の手前に重ねる */
export const ShelfPeople = memo(function ShelfPeople({ crowd, hasLadder }: Props & { hasLadder: boolean }) {
  return (
    <div className={`library-people library-people--shelf library-people--x${crowd.scale}`} aria-hidden="true">
      {hasLadder && <div className="library-people__ladder" />}
      {crowd.people
        .filter((p) => p.place !== "floor")
        .map((p) => (
          <PersonView key={p.id} person={p} scale={crowd.scale} />
        ))}
    </div>
  );
});

/** 床を歩く人。1人だけのときは、広く歩く */
export const FloorPeople = memo(function FloorPeople({ crowd }: Props) {
  const walkers = crowd.people.filter((p) => p.place === "floor");
  return (
    <div
      className={`library-people library-people--x${crowd.scale}${walkers.length === 1 ? " library-people--alone" : ""}`}
      aria-hidden="true"
    >
      {walkers.map((p) => (
        <PersonView key={p.id} person={p} scale={crowd.scale} />
      ))}
      {crowd.more > 0 && <span className="library-people__more">ほか{crowd.more}人</span>}
    </div>
  );
});
