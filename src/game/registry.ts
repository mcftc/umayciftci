import type { Both } from "@/i18n/routing";
import type { Line } from "./kit/lines";
import type { SongName } from "./kit/audio";

/** The shelf. A new game is one entry here and one folder under `games/` (see `load.ts`). */
export interface GameInfo {
  id: GameId;
  slug: Both;
  name: Both;
  /** What you do, in one sentence. */
  pitch: Both;
  /** Youngest age it was made for. */
  age: number;
  learns: Both;
  /** How a grown-up joins in; shown on the start screen. */
  together: Both;
  intro: Line;
  song: SongName | null;
  colour: string;
  minutes: number;
}
export type GameId = "bubbles" | "house" | "band" | "tower" | "cafe" | "draw" | "run" | "brush";

export const GAMES: GameInfo[] = [
  {
    id: "bubbles",
    slug: { tr: "kopuk-soleni", en: "bubble-splash" },
    name: { tr: "Köpük Şöleni", en: "Bubble Splash" },
    pitch: { tr: "Telefona üfle, baloncuk çıksın. Dokunarak patlat ya da kamerayı aç, ellerinle yakala.", en: "Blow on the phone to make bubbles. Pop them by touch, or turn on the camera and catch them with your hands." },
    age: 1,
    learns: { tr: "Renkler, sayılar, üflemek", en: "Colours, numbers, blowing" },
    together: { tr: "Sırayla üfleyin. Rengi siz söyleyin, o bulsun. Kamera açıkken yan yana durun.", en: "Take turns blowing. You name the colour, your child finds it. With the camera on, stand side by side." },
    intro: "popIntro",
    song: "play",
    colour: "#2f9ed8",
    minutes: 5,
  },
  {
    id: "house",
    slug: { tr: "cee-ee-apartmani", en: "peekaboo-house" },
    name: { tr: "Cee-ee Apartmanı", en: "Peekaboo House" },
    pitch: { tr: "Her pencerede başka bir hayvan yaşıyor. Aç, tanış, kimin nerede olduğunu hatırla, sonra ışıkları söndür.", en: "A different animal lives behind every window. Open, say hello, remember who is where, then turn off the lights." },
    age: 1,
    learns: { tr: "Hayvanlar ve hafıza", en: "Animals and memory" },
    together: { tr: "Pencere açılınca hayvanın sesini birlikte çıkarın. Sonunda ışıkları fısıldayarak söndürün; uykudan önce iyi gelir.", en: "Make the animal's noise together. At the end, whisper as you turn off the lights; it helps before sleep." },
    intro: "houseIntro",
    song: "day",
    colour: "#e0533d",
    minutes: 5,
  },
  {
    id: "band",
    slug: { tr: "hayvan-orkestrasi", en: "animal-band" },
    name: { tr: "Hayvan Orkestrası", en: "Animal Band" },
    pitch: { tr: "Her hayvan başka bir çalgı. Uyandır, birlikte çalsınlar.", en: "Every animal plays something else. Wake them up and they play together." },
    age: 2,
    learns: { tr: "Ritim ve dinleme", en: "Rhythm and listening" },
    together: { tr: "Bir hayvanı susturup “Kim sustu?” diye sorun. Renkli tuşlara siz de basın.", en: "Hush one animal and ask, “Who stopped?” You can play the coloured keys too." },
    intro: "bandIntro",
    song: null,
    colour: "#ff8a3d",
    minutes: 5,
  },
  {
    id: "cafe",
    slug: { tr: "pati-lokantasi", en: "paw-cafe" },
    name: { tr: "Pati Lokantası", en: "Paw Café" },
    pitch: { tr: "Sokaktaki dostlar acıkmış. Ne istediklerine bak, say, taslarını doldur.", en: "The street animals are hungry. See what they want, count it, fill the bowl." },
    age: 3,
    learns: { tr: "Saymak ve paylaşmak", en: "Counting and kindness" },
    together: { tr: "Koyduklarınızı birlikte sesli sayın. Oyundan sonra kapının önüne bir kap su bırakın.", en: "Count out loud together. After the game, put a bowl of water outside your door." },
    intro: "cafeIntro",
    song: "day",
    colour: "#e5383b",
    minutes: 6,
  },
  {
    id: "draw",
    slug: { tr: "ciz-canlansin", en: "draw-alive" },
    name: { tr: "Çiz, Canlansın", en: "Draw Alive" },
    pitch: { tr: "Parmağınla çiz, yapay zeka tahmin etsin, çizdiğin 3D olup adana yerleşsin.", en: "Draw with a finger, the AI guesses, and your drawing turns 3D and moves to your island." },
    age: 3,
    learns: { tr: "Çizmek ve hayal gücü", en: "Drawing and imagination" },
    together: { tr: "Sırayla çizin. Tahmin yanlışsa gülün, bir çizgi daha ekleyin.", en: "Take turns drawing. If the guess is wrong, laugh and add another line." },
    intro: "drawIntro",
    song: "day",
    colour: "#8f6fe0",
    minutes: 8,
  },
  {
    id: "tower",
    slug: { tr: "goge-kadar-kule", en: "sky-tower" },
    name: { tr: "Göğe Kadar Kule", en: "Sky Tower" },
    pitch: { tr: "Bloğu tam zamanında bırak. İki kişi sırayla göğe kadar çıkın.", en: "Drop the block at the right moment. Two players take turns, all the way up." },
    age: 3,
    learns: { tr: "Zamanlama ve sıra beklemek", en: "Timing and taking turns" },
    together: { tr: "İki kişilik oynayın. Yıkılınca “Güüüm!” deyin; en eğlencelisi o.", en: "Play with two. Shout “Boom!” when it falls; that is the best part." },
    intro: "towerIntro",
    song: "play",
    colour: "#1f8a7a",
    minutes: 5,
  },
  {
    id: "run",
    slug: { tr: "paytak-kosu", en: "waddle-run" },
    name: { tr: "Paytak Koşu", en: "Waddle Run" },
    pitch: { tr: "Umay koşuyor! Kaydır, zıpla, muzları topla.", en: "Umay is running! Swipe, jump and collect the bananas." },
    age: 5,
    learns: { tr: "Dikkat ve refleks", en: "Focus and reflexes" },
    together: { tr: "Aile rekorunu kim kıracak? Sırayla deneyin.", en: "Who holds the family record? Take turns." },
    intro: "runIntro",
    song: "run",
    colour: "#ffb01f",
    minutes: 4,
  },
  {
    id: "brush",
    slug: { tr: "dis-fircalama", en: "brush-time" },
    name: { tr: "Fırça Vakti", en: "Brush Time" },
    pitch: { tr: "Aslan dişlerini fırçalıyor, siz de fırçalayın. Müzik bitince iki dakika dolmuş olur.", en: "Lion brushes his teeth, and so do you. When the music ends, two minutes are up." },
    age: 2,
    learns: { tr: "Diş fırçalama alışkanlığı", en: "A tooth-brushing habit" },
    together: { tr: "Telefonu lavabonun yanına koyun, sabah akşam birlikte fırçalayın.", en: "Put the phone next to the sink and brush together, morning and night." },
    intro: "brushIntro",
    song: "play",
    colour: "#ff7fa3",
    minutes: 2,
  },
];

export const gameBySlug = (slug: string) => GAMES.find((g) => g.slug.tr === slug || g.slug.en === slug);
export const gameById = (id: GameId) => GAMES.find((g) => g.id === id)!;
