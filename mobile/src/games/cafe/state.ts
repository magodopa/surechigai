import type { Category } from "./catalog";

export type Dish = {
  id: number;
  recipeId: string | null;
  name: string;
  prefix: string | null;
  category: Category | null;
  tier: number;
  price: number;
  /** 材料をくれた人の名前。使った順で、同じ人は1回だけ */
  makers: string[];
};

export type GameState = {
  version: 1;
  money: number;
  knownRecipes: string[];
  /** レシピの id → 明かした材料の数 */
  hints: Record<string, number>;
  tools: string[];
  usedDeliveries: number[];
  shelf: Dish[];
  nextDishId: number;
  /** すれ違った人の id → 手伝ってもらった回数 */
  helped: Record<string, number>;
};

const INVALID_DATA = "喫茶のデータが壊れていて読めませんでした";

export function initialState(): GameState {
  return {
    version: 1,
    money: 300,
    knownRecipes: [],
    hints: {},
    tools: [],
    usedDeliveries: [],
    shelf: [],
    nextDishId: 1,
    helped: {},
  };
}

/** 壊れたデータで黙ってはじめからにすると進み具合が消えてしまうので、読めなければ投げる */
export function parseState(json: string | null): GameState {
  if (json === null) return initialState();

  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    throw new Error(INVALID_DATA);
  }
  if (!isGameState(value)) throw new Error(INVALID_DATA);
  return value;
}

export function serializeState(state: GameState): string {
  return JSON.stringify(state);
}

type Guard<T> = (value: unknown) => value is T;

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const isArrayOf = <T>(guard: Guard<T>): Guard<T[]> => (value): value is T[] => Array.isArray(value) && value.every(guard);
const isNullOr = <T>(guard: Guard<T>): Guard<T | null> => (value): value is T | null => value === null || guard(value);

const CATEGORIES: unknown[] = ["drink", "food", "sweet"];

function isCategory(value: unknown): value is Category {
  return CATEGORIES.includes(value);
}

function isDish(value: unknown): value is Dish {
  return (
    isObject(value) &&
    isNumber(value.id) &&
    isNullOr(isString)(value.recipeId) &&
    isString(value.name) &&
    isNullOr(isString)(value.prefix) &&
    isNullOr(isCategory)(value.category) &&
    isNumber(value.tier) &&
    isNumber(value.price) &&
    isArrayOf(isString)(value.makers)
  );
}

function isCounts(value: unknown): value is Record<string, number> {
  return isObject(value) && Object.values(value).every(isNumber);
}

function isGameState(value: unknown): value is GameState {
  return (
    isObject(value) &&
    value.version === 1 &&
    isNumber(value.money) &&
    isArrayOf(isString)(value.knownRecipes) &&
    isCounts(value.hints) &&
    isArrayOf(isString)(value.tools) &&
    isArrayOf(isNumber)(value.usedDeliveries) &&
    isArrayOf(isDish)(value.shelf) &&
    isNumber(value.nextDishId) &&
    isCounts(value.helped)
  );
}
