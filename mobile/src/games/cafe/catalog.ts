export type Category = "drink" | "food" | "sweet";

export type Recipe = {
  id: string;
  name: string;
  /** 並びは関係なく、同じ材料が同じ数だけあれば合う */
  ingredients: string[];
  category: Category;
  tier: 1 | 2 | 3;
  basePrice: number;
  tool?: string;
};

/** セットの枠。決まったレシピの料理か、決まった種類の料理ならどれでも入る */
export type SetSlot = { recipeId: string } | { category: Category };

export type SetRule = { name: string; multiplier: number; slots: [SetSlot, SetSlot] };

export const INGREDIENTS: Record<string, { name: string; rarity: 1 | 2 | 3 }> = {
  coffee_bean: { name: "コーヒー豆", rarity: 1 },
  milk: { name: "ミルク", rarity: 1 },
  bread: { name: "食パン", rarity: 1 },
  sugar: { name: "さとう", rarity: 1 },
  strawberry: { name: "いちご", rarity: 2 },
  egg: { name: "たまご", rarity: 2 },
  butter: { name: "バター", rarity: 2 },
  tea_leaf: { name: "紅茶の葉", rarity: 2 },
  honey: { name: "はちみつ", rarity: 3 },
  chocolate: { name: "チョコレート", rarity: 3 },
  vanilla: { name: "バニラ", rarity: 3 },
  matcha: { name: "抹茶", rarity: 3 },
};

export const TOOLS: Record<string, { name: string; price: number }> = {
  frying_pan: { name: "フライパン", price: 300 },
  oven: { name: "オーブン", price: 800 },
  chasen: { name: "茶せん", price: 500 },
  ice_maker: { name: "アイスメーカー", price: 1200 },
};

export const RECIPES: Recipe[] = [
  { id: "cafe_latte", name: "カフェラテ", ingredients: ["coffee_bean", "milk"], category: "drink", tier: 1, basePrice: 120 },
  { id: "toast", name: "バタートースト", ingredients: ["bread", "butter"], category: "food", tier: 1, basePrice: 100 },
  { id: "milk_tea", name: "ミルクティー", ingredients: ["tea_leaf", "milk"], category: "drink", tier: 1, basePrice: 120 },
  { id: "sweet_coffee", name: "あまいコーヒー", ingredients: ["coffee_bean", "sugar"], category: "drink", tier: 1, basePrice: 90 },
  { id: "hot_milk", name: "ホットミルク", ingredients: ["milk", "sugar"], category: "drink", tier: 1, basePrice: 90 },
  { id: "sweet_tea", name: "あまい紅茶", ingredients: ["tea_leaf", "sugar"], category: "drink", tier: 1, basePrice: 100 },
  { id: "egg_sandwich", name: "たまごサンド", ingredients: ["bread", "egg"], category: "food", tier: 1, basePrice: 110 },
  { id: "strawberry_sandwich", name: "いちごサンド", ingredients: ["bread", "strawberry"], category: "food", tier: 1, basePrice: 110 },
  { id: "coffee_toast", name: "コーヒートースト", ingredients: ["bread", "coffee_bean"], category: "food", tier: 1, basePrice: 90 },
  { id: "honey_latte", name: "はちみつカフェラテ", ingredients: ["coffee_bean", "milk", "honey"], category: "drink", tier: 2, basePrice: 180 },
  { id: "honey_toast", name: "はちみつトースト", ingredients: ["bread", "butter", "honey"], category: "food", tier: 2, basePrice: 200 },
  { id: "strawberry_milk", name: "いちごミルク", ingredients: ["strawberry", "milk", "sugar"], category: "drink", tier: 1, basePrice: 160 },
  { id: "pancake", name: "パンケーキ", ingredients: ["egg", "milk", "sugar"], category: "sweet", tier: 2, basePrice: 220, tool: "frying_pan" },
  { id: "cookie", name: "クッキー", ingredients: ["butter", "sugar", "egg"], category: "sweet", tier: 2, basePrice: 200, tool: "oven" },
  { id: "matcha_latte", name: "抹茶ラテ", ingredients: ["matcha", "milk", "sugar"], category: "drink", tier: 2, basePrice: 240, tool: "chasen" },
  { id: "shortcake", name: "いちごのショートケーキ", ingredients: ["strawberry", "egg", "sugar"], category: "sweet", tier: 3, basePrice: 320, tool: "oven" },
  { id: "chocolate_cake", name: "チョコレートケーキ", ingredients: ["chocolate", "egg", "butter"], category: "sweet", tier: 3, basePrice: 340, tool: "oven" },
  { id: "vanilla_ice", name: "バニラアイス", ingredients: ["vanilla", "milk", "sugar"], category: "sweet", tier: 3, basePrice: 300, tool: "ice_maker" },
];

export const SETS: SetRule[] = [
  { name: "モーニングセット", multiplier: 1.5, slots: [{ recipeId: "cafe_latte" }, { recipeId: "toast" }] },
  { name: "ティータイム", multiplier: 1.4, slots: [{ recipeId: "milk_tea" }, { category: "sweet" }] },
  { name: "ドリンクセット", multiplier: 1.2, slots: [{ category: "drink" }, { category: "food" }] },
];
