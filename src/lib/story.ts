import type { Both, Locale } from "@/i18n/routing";

/**
 * The story maker's choices. The child's name never leaves the device: the model writes the mark below
 * instead of a name, and the page puts the name in.
 */
export const NAME_MARK = "{AD}";

interface Choice {
  id: string;
  label: Both;
  /** What the model is told. */
  say: Both;
}
export const PETS: (Choice & { model: string })[] = [
  { id: "cat", model: "cat", label: { tr: "Kedi", en: "Cat" }, say: { tr: "minik bir kedi", en: "a little cat" } },
  { id: "bunny", model: "bunny", label: { tr: "Tavşan", en: "Bunny" }, say: { tr: "yumuşacık bir tavşan", en: "a soft bunny" } },
  { id: "elephant", model: "elephant", label: { tr: "Fil", en: "Elephant" }, say: { tr: "utangaç bir fil", en: "a shy elephant" } },
  { id: "penguin", model: "penguin", label: { tr: "Penguen", en: "Penguin" }, say: { tr: "paytak bir penguen", en: "a waddling penguin" } },
  { id: "lion", model: "lion", label: { tr: "Aslan", en: "Lion" }, say: { tr: "yumuşak kalpli bir aslan", en: "a soft-hearted lion" } },
  { id: "panda", model: "panda", label: { tr: "Panda", en: "Panda" }, say: { tr: "uykucu bir panda", en: "a sleepy panda" } },
];
export const PLACES: Choice[] = [
  { id: "forest", label: { tr: "Fısıldayan orman", en: "Whispering forest" }, say: { tr: "fısıldayan bir orman", en: "a whispering forest" } },
  { id: "moon", label: { tr: "Ay", en: "The Moon" }, say: { tr: "ayın üstü", en: "the surface of the moon" } },
  { id: "sea", label: { tr: "Denizin altı", en: "Under the sea" }, say: { tr: "denizin altı", en: "the bottom of the sea" } },
  { id: "cloud", label: { tr: "Bulutların üstü", en: "Above the clouds" }, say: { tr: "bulutların üstü", en: "the land above the clouds" } },
];
export const LESSONS: Choice[] = [
  { id: "share", label: { tr: "Paylaşmak", en: "Sharing" }, say: { tr: "paylaşmanın mutluluğu", en: "the joy of sharing" } },
  { id: "brave", label: { tr: "Cesaret", en: "Being brave" }, say: { tr: "karanlıktan korkmamak, küçük bir cesaret", en: "a small act of courage, not fearing the dark" } },
  { id: "sleep", label: { tr: "Uykuya dalmak", en: "Falling asleep" }, say: { tr: "günü bırakıp huzurla uykuya dalmak", en: "letting go of the day and falling asleep in peace" } },
  { id: "sorry", label: { tr: "Özür dilemek", en: "Saying sorry" }, say: { tr: "özür dilemek ve barışmak", en: "saying sorry and making up" } },
];

export interface Wish {
  pet: string;
  place: string;
  lesson: string;
}
const of = <T extends Choice>(list: T[], id: string) => list.find((c) => c.id === id) ?? list[0];
export const isWish = (w: Wish) => PETS.some((c) => c.id === w.pet) && PLACES.some((c) => c.id === w.place) && LESSONS.some((c) => c.id === w.lesson);

export function storyPrompt(wish: Wish, locale: Locale) {
  const pet = of(PETS, wish.pet).say[locale];
  const place = of(PLACES, wish.place).say[locale];
  const lesson = of(LESSONS, wish.lesson).say[locale];
  return locale === "tr"
    ? {
        system:
          "Sen 2-6 yaş çocukları için uyku masalı yazan usta bir Türk yazarsın. Doğal, akıcı, tertemiz bir İstanbul Türkçesiyle yazarsın; çeviri kokan cümle kurmazsın. Cümlelerin kısa, sesli okumaya uygun ve ritimlidir. Korkutucu, şiddet içeren, üzücü hiçbir şey, marka, din ya da siyaset yazmazsın. Yalnızca masalı yazarsın; açıklama, başlık işareti ya da emoji eklemezsin.",
        prompt: `Bir uyku masalı yaz.\nKahraman: adı ${NAME_MARK} olan bir çocuk. Adı her geçtiğinde aynen ${NAME_MARK} yaz ve ona ek getirme (örneğin "${NAME_MARK} güldü" olur; "${NAME_MARK}'in" olmaz). Çocuğun cinsiyetini belirtme.\nYol arkadaşı: ${pet}.\nYer: ${place}.\nMasalın içinden geçen duygu: ${lesson}. Bunu öğüt vererek değil, olayla anlat.\nİlk satır kısa bir masal adı olsun. Sonra boş satır ve 6-7 kısa paragraf. Bir cümle masal boyunca üç kez tekrar etsin ki çocuk da söyleyebilsin. Tempo sona doğru yavaşlasın; son paragrafta herkes uykuya dalsın.`,
      }
    : {
        system:
          "You are a master writer of bedtime stories for children aged 2 to 6. Your sentences are short, rhythmic and made to be read aloud. Nothing frightening, violent or sad, no brands, religion or politics. You write only the story: no comments, no markdown, no emoji.",
        prompt: `Write a bedtime story.\nHero: a child called ${NAME_MARK}. Always write exactly ${NAME_MARK} for the name and do not reveal whether the child is a girl or a boy.\nCompanion: ${pet}.\nPlace: ${place}.\nThe feeling that runs through it: ${lesson}. Show it through what happens, never as advice.\nThe first line is a short title. Then an empty line and 6-7 short paragraphs. One sentence comes back three times so a child can join in. Slow down towards the end; in the last paragraph everybody falls asleep.`,
      };
}

/**
 * A hand-written story for when the writer cannot be reached: the page must never leave a tired parent
 * without a story.
 */
export function shelfStory(wish: Wish, locale: Locale): string {
  const pet = of(PETS, wish.pet).label[locale];
  const place = of(PLACES, wish.place).label[locale];
  const middle: Record<string, Both> = {
    share: {
      tr: `Yolda bir kurabiye buldular. Yalnızca bir taneydi. ${NAME_MARK} kurabiyeyi ikiye böldü. "Yarısı sana, yarısı bana" dedi. ${pet} gülümsedi. Tuhaf şey: yarım kurabiye, bütün kurabiyeden daha tatlıydı.`,
      en: `On the way they found a biscuit. Only one. ${NAME_MARK} broke it in two. "Half for you, half for me." ${pet} smiled. A strange thing: half a biscuit tasted sweeter than a whole one.`,
    },
    brave: {
      tr: `Birden ışık azaldı. ${pet} fısıldadı: "Karanlık biraz büyük, değil mi?" ${NAME_MARK} elini uzattı. "El ele tutuşursak küçülür" dedi. Tutuştular. Gerçekten de karanlık küçücük, yumuşacık bir battaniye oluverdi.`,
      en: `All at once the light grew dim. ${pet} whispered, "The dark is rather big, isn't it?" ${NAME_MARK} held out a hand. "If we hold hands, it gets smaller." They did. And the dark became a small, soft blanket.`,
    },
    sleep: {
      tr: `${pet} esnedi. Esneme ${NAME_MARK} için de bulaşıcıydı. "Bugün ne güzeldi" dedi ${NAME_MARK}. "Evet" dedi ${pet}. "Onu burada bırakalım. Yarın yenisi gelecek."`,
      en: `${pet} yawned. ${NAME_MARK} caught the yawn too. "Today was lovely," said ${NAME_MARK}. "Yes," said ${pet}. "Let us leave it here. A new one comes tomorrow."`,
    },
    sorry: {
      tr: `${NAME_MARK} koşarken ${pet} için önemli olan taşı deviriverdi. İkisi de sustu. Sonra ${NAME_MARK} yavaşça "Özür dilerim" dedi. Birlikte taşı yerine koydular. Taş eskisinden daha güzel durdu.`,
      en: `${NAME_MARK} ran and knocked over the stone that ${pet} loved. They were both quiet. Then ${NAME_MARK} said softly, "I am sorry." Together they put the stone back. It stood better than before.`,
    },
  };
  return locale === "tr"
    ? `${NAME_MARK} ve Küçük Işık

Bir varmış, bir yokmuş. Bir akşam ${NAME_MARK} pencereden dışarı bakmış. Gökte minicik bir ışık yanıp sönüyormuş. "Tık tık, küçük ışık, bizi nereye götüreceksin?"

Işık usulca aşağı inmiş. Yanında bir de arkadaş varmış: ${pet}. "Hazır mısın?" demiş ${pet}. "Gidiyoruz."

Göz açıp kapayıncaya kadar varmışlar. ${place} çok sessizmiş, çok da güzelmiş. "Tık tık, küçük ışık, bizi nereye getirdin?"

${middle[wish.lesson]?.tr ?? middle.share.tr}

Küçük ışık yorulmaya başlamış. Bir yanmış, bir sönmüş. ${pet} yavaşça oturmuş. ${NAME_MARK} da yanına oturmuş.

"Tık tık, küçük ışık, bizi eve götürür müsün?" Işık onları yumuşacık bir yatağa bırakmış. Yastık serinmiş, battaniye sıcacıkmış.

${pet} gözlerini kapatmış. ${NAME_MARK} gözlerini kapatmış. Küçük ışık da en son, usulca sönmüş. İyi geceler.`
    : `${NAME_MARK} and the Little Light

Once upon a time, one evening, ${NAME_MARK} looked out of the window. High in the sky a tiny light blinked on and off. "Blink, blink, little light, where will you take us?"

The light came slowly down. It had brought a friend: ${pet}. "Are you ready?" asked ${pet}. "Here we go."

In the blink of an eye they were there. ${place}: so quiet, and so beautiful. "Blink, blink, little light, where have you brought us?"

${middle[wish.lesson]?.en ?? middle.share.en}

The little light was getting tired. On, it blinked, and off. ${pet} sat down slowly. ${NAME_MARK} sat down too.

"Blink, blink, little light, will you take us home?" The light laid them in a soft, soft bed. The pillow was cool and the blanket was warm.

${pet} closed both eyes. ${NAME_MARK} closed both eyes. And last of all, very gently, the little light went out. Good night.`;
}

/** Turkish endings change with the name; the texts avoid them, and this catches what slips through. */
export const withName = (text: string, name: string) => text.replaceAll(NAME_MARK, name).replace(/\{AD\b\}?/g, name);
