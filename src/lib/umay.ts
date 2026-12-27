import type { Both } from "@/i18n/routing";

/** The one place for facts about Umay. Born in the night of 2 September 2025 at 02:00, three days early. */
export const BIRTH = new Date("2025-09-02T02:00:00+03:00");

export interface Age {
  years: number;
  months: number;
  days: number;
  totalDays: number;
}

/** Calendar age in Turkey's time, whatever the server's or visitor's clock is set to. */
export function ageAt(now: Date): Age {
  const local = (d: Date) => {
    const [y, m, day] = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(d).split("-").map(Number);
    return { y, m, day };
  };
  const a = local(BIRTH);
  const b = local(now);
  let years = b.y - a.y;
  let months = b.m - a.m;
  let days = b.day - a.day;
  if (days < 0) {
    months--;
    days += new Date(Date.UTC(b.y, b.m - 1, 0)).getUTCDate();
  }
  if (months < 0) {
    years--;
    months += 12;
  }
  return { years, months, days, totalDays: Math.floor((now.getTime() - BIRTH.getTime()) / 86_400_000) };
}

/** Her teeth today. A new one? Change it here: the texts and the 3D Umay's smile both follow. */
export const TEETH = { top: 3, bottom: 2 };
export const TEETH_COUNT = TEETH.top + TEETH.bottom;

export const MILESTONES: { title: Both; note: Both; colour: string }[] = [
  { title: { tr: "İlk nefes", en: "First breath" }, note: { tr: "2 Eylül 2025, 02.00. Üç gün erken geldim, merak ettim.", en: "2 September 2025, 02:00. Three days early; I was curious." }, colour: "#e5383b" },
  { title: { tr: "İlk gülümseme", en: "First smile" }, note: { tr: "O günden beri kimse eskisi gibi değil.", en: "Nobody has been the same since." }, colour: "#ff8a3d" },
  { title: { tr: "İlk ek gıda", en: "First solid food" }, note: { tr: "Muz. Yarısı yüzümde kaldı.", en: "Banana. Half of it stayed on my face." }, colour: "#ffc93c" },
  { title: { tr: "Desteksiz oturma", en: "Sitting on my own" }, note: { tr: "Dünya bu açıdan daha ilginç.", en: "The world is more interesting from up here." }, colour: "#4fb35a" },
  { title: { tr: `${TEETH_COUNT} diş`, en: `${TEETH_COUNT} teeth` }, note: { tr: "Her şeyi onlarla deniyorum.", en: "I test everything with them." }, colour: "#3a86ff" },
  { title: { tr: "Yürüyorum!", en: "Walking!" }, note: { tr: "Desteksiz. Şimdi sıra çekmecelerde.", en: "All by myself. Next: the drawers." }, colour: "#8f6fe0" },
];

export const DOING: Both[] = [
  { tr: "Çekmeceleri tek tek boşaltıyor", en: "Emptying the drawers one by one" },
  { tr: "Koridorda hız denemesi yapıyor", en: "Testing her top speed in the hallway" },
  { tr: `${TEETH_COUNT} dişiyle her şeyi deniyor`, en: `Trying everything with all ${TEETH_COUNT} teeth` },
  { tr: "Ayıcığına bir şeyler anlatıyor", en: "Telling her teddy a long story" },
  { tr: "Sebepsiz yere gülüyor", en: "Laughing for no reason at all" },
  { tr: "Evde devriye geziyor", en: "On patrol round the house" },
  { tr: "Oyuncakları fırlatıp düşüşünü izliyor", en: "Dropping toys to watch them fall" },
  { tr: "Kısa bir şekerleme yapıyor", en: "Having a little nap" },
];

export interface Photo {
  id: string;
  w: number;
  h: number;
  text: Both;
}
export const PHOTOS: Photo[] = [
  { id: "red-hat", w: 933, h: 1400, text: { tr: "Kırmızı şapkam ve dev fiyongum. Oyunlardaki ben, buradan.", en: "My red hat and giant bow. The me in the games comes from here." } },
  { id: "laugh", w: 647, h: 1400, text: { tr: "Kahkaha!", en: "Big laugh!" } },
  { id: "sailor", w: 647, h: 858, text: { tr: "Denizci elbisemle selam veriyorum.", en: "Saluting in my sailor dress." } },
  { id: "ball-pit", w: 788, h: 1400, text: { tr: "Top havuzu: en sevdiğim yer.", en: "The ball pit: my favourite place." } },
  { id: "sunglasses", w: 788, h: 1400, text: { tr: "Güneş yok ama olsun.", en: "No sun, but who cares." } },
  { id: "sofa", w: 1200, h: 900, text: { tr: "Kısa bir mola.", en: "A short break." } },
  { id: "teddy", w: 1050, h: 1400, text: { tr: "Ayıcığımla düşünüyoruz.", en: "Teddy and I are thinking." } },
  { id: "play-mat", w: 1050, h: 1400, text: { tr: "Sarı tulum, iş başında.", en: "Yellow pyjamas, hard at work." } },
];
export const photoUrl = (id: string) => `/photos/${id}.webp`;
export const blockUrl = (id: string) => `/photos/${id}-block.webp`;
