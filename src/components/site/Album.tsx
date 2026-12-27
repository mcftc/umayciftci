"use client";

import Image from "next/image";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { Locale } from "@/i18n/routing";
import { blockUrl, PHOTOS, photoUrl } from "@/lib/umay";

/** The pictures as small squares; one touch opens them large, one after another. */
export function Album({ locale }: { locale: Locale }) {
  const t = useTranslations("home");
  const dialog = useRef<HTMLDialogElement>(null);
  const [at, setAt] = useState(0);
  const photo = PHOTOS[at];
  const go = (by: number) => setAt((n) => (n + by + PHOTOS.length) % PHOTOS.length);
  return (
    <>
      <ul className="mt-5 grid grid-cols-4 gap-2 sm:gap-2.5">
        {PHOTOS.map((p, i) => (
          <li key={p.id}>
            <button
              type="button"
              onClick={() => {
                setAt(i);
                dialog.current?.showModal();
              }}
              className="block w-full overflow-hidden rounded-2xl border-4 border-white shadow-[0_.25rem_0_rgba(31,47,86,.15)] transition-transform odd:rotate-[-2deg] even:rotate-[2deg] hover:rotate-0 hover:scale-105"
            >
              <Image src={blockUrl(p.id)} alt={p.text[locale]} width={160} height={160} className="aspect-square w-full object-cover" />
            </button>
          </li>
        ))}
      </ul>
      <dialog
        ref={dialog}
        aria-label={t("album.title")}
        onClick={(e) => e.target === dialog.current && dialog.current.close()}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") go(1);
          if (e.key === "ArrowLeft") go(-1);
        }}
        className="m-auto max-h-[96dvh] w-[min(94vw,46rem)] overflow-visible bg-transparent backdrop:bg-ink/75"
      >
        <figure className="card-paper p-3 sm:p-4">
          <Image key={photo.id} src={photoUrl(photo.id)} alt={photo.text[locale]} width={photo.w} height={photo.h} sizes="(max-width: 48rem) 94vw, 46rem" className="pop-in mx-auto max-h-[74dvh] w-auto rounded-2xl object-contain" />
          <figcaption className="mt-3 flex items-center gap-3">
            <button type="button" aria-label={t("album.back")} onClick={() => go(-1)} className="grid size-12 shrink-0 place-items-center rounded-full bg-sky">
              <ChevronLeft />
            </button>
            <span className="flex-1 text-center text-lg leading-snug">{photo.text[locale]}</span>
            <button type="button" aria-label={t("album.next")} onClick={() => go(1)} className="grid size-12 shrink-0 place-items-center rounded-full bg-sky">
              <ChevronRight />
            </button>
          </figcaption>
        </figure>
        <button type="button" aria-label={t("album.close")} onClick={() => dialog.current?.close()} className="absolute -right-1 -top-3 grid size-12 place-items-center rounded-full bg-red text-white shadow-lg">
          <X />
        </button>
      </dialog>
    </>
  );
}
