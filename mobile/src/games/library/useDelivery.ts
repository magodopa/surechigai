import { type RefObject, useEffect, useRef, useState } from "react";
import type { Crowd, Person } from "./crowd";
import type { Flight } from "./StacksFlights";
import type { Point } from "./StacksPrizes";
import { bringBack, EMPTY_TRUCKS, load, MAX_TRUCKS, type Truck, unload } from "./trucks";
import { useLater } from "./useLater";

/** 受け取ったあとに持っている本の色(下から順)。justGot は、受け取った直後の間 */
export type Hands = { books: string[]; justGot: boolean };

const FLY_MS = 350;
const HOLD_MS = 600;
/** 満杯になってから、空にするまでと、戻ってくるまで。StacksFloorTools.css の動き(0.5秒待って3秒)と同じ */
const UNLOAD_MS = 2_000;
const BACK_MS = 3_500;
const MAX_STACK = 3;

const HOP: Keyframe[] = [
  { transform: "translateY(-4px)", easing: "steps(1)" },
  { transform: "translateY(-8px)", easing: "steps(1)" },
  { transform: "translateY(-4px)", easing: "steps(1)" },
  { transform: "none" },
];

/**
 * 棚から取った本を、取った本人(かブックトラック)へ飛ばして持たせる。
 * 床の人は3冊たまったら近くのブックトラックへ置く。位置はどれも root の左上から
 */
export function useDelivery(rootRef: RefObject<HTMLElement | null>, crowd: Crowd, ownedTrucks: number) {
  const [hands, setHands] = useState<ReadonlyMap<string, Hands>>(new Map());
  const [trucks, setTrucks] = useState(EMPTY_TRUCKS);
  const [flights, setFlights] = useState<Flight[]>([]);
  // タイマーの中から読むので、hands と trucks はここが正で、state は描画用の写し
  const latest = useRef({ hands, trucks, crowd, ownedTrucks });
  latest.current.crowd = crowd;
  latest.current.ownedTrucks = ownedTrucks;
  const holdTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const seq = useRef(0);
  const later = useLater();

  const changeHands = (id: string, next: Hands) => {
    latest.current.hands = new Map(latest.current.hands).set(id, next);
    setHands(latest.current.hands);
  };
  const changeTrucks = (next: Truck[]) => {
    latest.current.trucks = next;
    setTrucks(next);
  };

  // 帰った人の本は忘れる。残すと、次に来たときに前の本を持ったまま現れる
  useEffect(() => {
    const kept = [...latest.current.hands].filter(([id]) => crowd.people.some((p) => p.id === id));
    if (kept.length === latest.current.hands.size) return;
    latest.current.hands = new Map(kept);
    setHands(latest.current.hands);
  }, [crowd]);

  const findPerson = (id: string) => latest.current.crowd.people.find((p) => p.id === id);
  const booksOf = (person: Person) => latest.current.hands.get(person.id)?.books ?? person.books;

  /** いまの位置。歩いたり登ったりしている途中のずれも入る */
  const locate = (selector: string) => {
    const root = rootRef.current?.getBoundingClientRect();
    const rect = rootRef.current?.querySelector(selector)?.getBoundingClientRect();
    if (!root || !rect) return undefined;
    return { x: rect.left - root.left + rect.width / 2, bottom: rect.bottom - root.top };
  };

  /** 胸の前の本の中心。床の人は、積んだ本の上。足もとからのドット数で決める */
  const handsPoint = (person: Person): Point | undefined => {
    const at = locate(`[data-person="${person.id}"]`);
    if (!at) return undefined;
    const dots = person.place === "floor" ? 12 + 4 * Math.min(MAX_STACK - 1, booksOf(person).length) : 14;
    return { x: at.x, y: at.bottom - dots * latest.current.crowd.scale };
  };

  const fly = (from: Point, to: Point, color: string, scale: number) => {
    const id = ++seq.current;
    setFlights((all) => [...all, { id, from, to, color, scale }]);
    later(() => setFlights((all) => all.filter((f) => f.id !== id)), FLY_MS);
  };

  /** 運び出し中でない、いちばん近いブックトラックへ入れる。1台もなければ false */
  const sendToTruck = (from: Point, books: string[], scale: number) => {
    const [nearest] = latest.current.trucks
      .slice(0, latest.current.ownedTrucks)
      .flatMap((truck, index) => {
        const at = truck.away ? undefined : locate(`[data-truck="${index}"]`);
        return at ? [{ index, ...at }] : [];
      })
      .sort((a, b) => Math.abs(a.x - from.x) - Math.abs(b.x - from.x));
    if (!nearest) return false;

    const { index } = nearest;
    fly(from, { x: nearest.x, y: nearest.bottom - 16 }, books[books.length - 1], scale);
    later(() => {
      if (latest.current.trucks[index].away) return; // 飛んでいる間に満杯になった
      changeTrucks(load(latest.current.trucks, index, books));
      if (!latest.current.trucks[index].away) return;
      later(() => changeTrucks(unload(latest.current.trucks, index)), UNLOAD_MS);
      later(() => changeTrucks(bringBack(latest.current.trucks, index)), BACK_MS);
    }, FLY_MS);
    return true;
  };

  const putDown = (person: Person) => {
    const from = handsPoint(person);
    if (!from || !sendToTruck(from, booksOf(person), latest.current.crowd.scale)) return false;
    changeHands(person.id, { books: [], justGot: false });
    return true;
  };

  const receive = (id: string, color: string) => {
    const person = findPerson(id);
    if (!person) return; // 飛んでいる間に帰った
    changeHands(id, { books: person.place === "floor" ? [...booksOf(person), color] : [color], justGot: true });
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      rootRef.current?.querySelector(`[data-person="${id}"] img`)?.animate(HOP, 300);
    }
    clearTimeout(holdTimers.current.get(id));
    holdTimers.current.set(id, later(() => settle(id), HOLD_MS));
  };

  const settle = (id: string) => {
    holdTimers.current.delete(id);
    const person = findPerson(id);
    if (!person) return;
    changeHands(id, { books: booksOf(person), justGot: false });
    if (person.place === "floor" && booksOf(person).length >= MAX_STACK) putDown(person);
  };

  /** taker は Taker の key。絵にいないもの(仕分け機と、入りきらなかった人)の本は飛ばさない */
  const deliver = (taker: string, from: Point, color: string) => {
    if (taker === "truck") {
      sendToTruck(from, [color], 2);
      return;
    }
    const person = findPerson(taker);
    if (!person) return;
    if (person.place === "floor" && booksOf(person).length >= MAX_STACK && !putDown(person)) {
      if (latest.current.ownedTrucks > 0) return; // 全部運び出し中。抱えたまま次の機会を待つ
      changeHands(taker, { books: [], justGot: false });
    }
    const to = handsPoint(person);
    if (!to) return;
    fly(from, to, color, latest.current.crowd.scale);
    later(() => receive(taker, color), FLY_MS);
  };

  return { hands, trucks: trucks.slice(0, Math.min(MAX_TRUCKS, ownedTrucks)), flights, deliver };
}
