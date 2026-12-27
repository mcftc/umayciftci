import type { Both } from "@/i18n/routing";

/**
 * What a drawing can turn into. The key is the name in the recogniser's own list; only these are
 * considered when it guesses, so it never answers with something the island has no toy for.
 */
export interface Thing {
  name: Both;
  model: string;
  kind: "pet" | "land" | "big" | "sky" | "plant";
  size?: number;
}
export const THINGS: Record<string, Thing> = {
  cat: { name: { tr: "Kedi", en: "Cat" }, model: "cat", kind: "pet" },
  dog: { name: { tr: "Köpek", en: "Dog" }, model: "dog", kind: "pet" },
  fish: { name: { tr: "Balık", en: "Fish" }, model: "pet-fish", kind: "pet" },
  rabbit: { name: { tr: "Tavşan", en: "Bunny" }, model: "bunny", kind: "pet" },
  bear: { name: { tr: "Ayı", en: "Bear" }, model: "polar", kind: "pet" },
  panda: { name: { tr: "Panda", en: "Panda" }, model: "panda", kind: "pet" },
  cow: { name: { tr: "İnek", en: "Cow" }, model: "cow", kind: "pet" },
  pig: { name: { tr: "Domuzcuk", en: "Pig" }, model: "pig", kind: "pet" },
  lion: { name: { tr: "Aslan", en: "Lion" }, model: "lion", kind: "pet" },
  elephant: { name: { tr: "Fil", en: "Elephant" }, model: "elephant", kind: "pet" },
  giraffe: { name: { tr: "Zürafa", en: "Giraffe" }, model: "giraffe", kind: "pet" },
  monkey: { name: { tr: "Maymun", en: "Monkey" }, model: "monkey", kind: "pet" },
  penguin: { name: { tr: "Penguen", en: "Penguin" }, model: "penguin", kind: "pet" },
  crab: { name: { tr: "Yengeç", en: "Crab" }, model: "crab", kind: "pet" },
  bee: { name: { tr: "Arı", en: "Bee" }, model: "bee", kind: "pet" },
  bird: { name: { tr: "Kuş", en: "Bird" }, model: "parrot", kind: "pet" },
  apple: { name: { tr: "Elma", en: "Apple" }, model: "apple", kind: "land" },
  banana: { name: { tr: "Muz", en: "Banana" }, model: "banana", kind: "land" },
  carrot: { name: { tr: "Havuç", en: "Carrot" }, model: "carrot", kind: "land" },
  pear: { name: { tr: "Armut", en: "Pear" }, model: "pear", kind: "land" },
  strawberry: { name: { tr: "Çilek", en: "Strawberry" }, model: "strawberry", kind: "land" },
  grapes: { name: { tr: "Üzüm", en: "Grapes" }, model: "grapes", kind: "land" },
  watermelon: { name: { tr: "Karpuz", en: "Watermelon" }, model: "watermelon", kind: "land" },
  pineapple: { name: { tr: "Ananas", en: "Pineapple" }, model: "pineapple", kind: "land" },
  pizza: { name: { tr: "Pizza", en: "Pizza" }, model: "pizza", kind: "land" },
  "birthday cake": { name: { tr: "Pasta", en: "Cake" }, model: "cake-birthday", kind: "land" },
  cookie: { name: { tr: "Kurabiye", en: "Cookie" }, model: "cookie-chocolate", kind: "land" },
  donut: { name: { tr: "Donut", en: "Donut" }, model: "donut-sprinkles", kind: "land" },
  "ice cream": { name: { tr: "Dondurma", en: "Ice cream" }, model: "ice-cream", kind: "land" },
  lollipop: { name: { tr: "Lolipop", en: "Lollipop" }, model: "lollypop", kind: "land" },
  cup: { name: { tr: "Fincan", en: "Cup" }, model: "cup", kind: "land" },
  mushroom: { name: { tr: "Mantar", en: "Mushroom" }, model: "mushroom", kind: "plant", size: 2.2 },
  house: { name: { tr: "Ev", en: "House" }, model: "house", kind: "big", size: 1.7 },
  castle: { name: { tr: "Kale", en: "Castle" }, model: "castle", kind: "big", size: 1.5 },
  tent: { name: { tr: "Çadır", en: "Tent" }, model: "tent_smallOpen", kind: "big", size: 1.2 },
  tree: { name: { tr: "Ağaç", en: "Tree" }, model: "oak", kind: "plant", size: 1.1 },
  "palm tree": { name: { tr: "Palmiye", en: "Palm tree" }, model: "palm", kind: "plant", size: 1.1 },
  flower: { name: { tr: "Çiçek", en: "Flower" }, model: "red", kind: "plant", size: 1.7 },
  cactus: { name: { tr: "Kaktüs", en: "Cactus" }, model: "cactus_short", kind: "land" },
  snowman: { name: { tr: "Kardan adam", en: "Snowman" }, model: "snowman", kind: "big", size: 1 },
  car: { name: { tr: "Araba", en: "Car" }, model: "sedan", kind: "big", size: 1.05 },
  truck: { name: { tr: "Kamyon", en: "Truck" }, model: "truck", kind: "big", size: 1.15 },
  train: { name: { tr: "Tren", en: "Train" }, model: "train", kind: "big", size: 1.3 },
  sailboat: { name: { tr: "Yelkenli", en: "Sailboat" }, model: "boat", kind: "big", size: 1.3 },
  "hot air balloon": { name: { tr: "Uçan balon", en: "Hot-air balloon" }, model: "hot-air-balloon", kind: "sky", size: 1.5 },
  sun: { name: { tr: "Güneş", en: "Sun" }, model: "sun", kind: "sky", size: 0.55 },
  cloud: { name: { tr: "Bulut", en: "Cloud" }, model: "cloud", kind: "sky", size: 0.6 },
  star: { name: { tr: "Yıldız", en: "Star" }, model: "star", kind: "sky", size: 0.8 },
  umbrella: { name: { tr: "Şemsiye", en: "Umbrella" }, model: "umbrella", kind: "land", size: 0.9 },
  guitar: { name: { tr: "Gitar", en: "Guitar" }, model: "guitar", kind: "land", size: 0.9 },
  chair: { name: { tr: "Sandalye", en: "Chair" }, model: "chair", kind: "land", size: 0.7 },
  bed: { name: { tr: "Yatak", en: "Bed" }, model: "bedSingle", kind: "big", size: 1.1 },
  "teddy-bear": { name: { tr: "Oyuncak ayı", en: "Teddy bear" }, model: "bear", kind: "land", size: 0.75 },
  duck: { name: { tr: "Ördek", en: "Duck" }, model: "duck", kind: "land", size: 0.75 },
};

/** Easy ones first: ideas for "what shall we draw?". */
export const IDEAS = ["sun", "house", "fish", "flower", "apple", "cat", "tree", "star", "ice cream", "car", "cloud", "sailboat", "snowman", "carrot", "cup", "umbrella"];
