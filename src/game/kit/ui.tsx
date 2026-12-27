"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { sfx } from "./audio";

/** The big soft button of the whole site: it squashes when pressed. */
export function BigButton({ className, colour = "var(--color-red)", children, onClick, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { colour?: string }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        sfx.tap();
        onClick?.(e);
      }}
      style={{ "--c": colour } as React.CSSProperties}
      className={cn("btn-toy", className)}
      {...props}
    >
      {children}
    </button>
  );
}

/** Round 64 px control over a game; labelled for screen readers because it only shows a picture. */
export function RoundButton({ label, className, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      className={cn(
        "pointer-events-auto grid size-14 shrink-0 place-items-center rounded-full bg-white text-ink shadow-[0_4px_0_rgba(31,47,86,.18)] transition-transform active:translate-y-1 active:shadow-none sm:size-16 [&_svg]:size-7",
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/** Choices inside a game: colours, numbers, one or two players. */
export function Chips<T extends string>({ options, value, onPick, label }: { options: { id: T; label: string; icon?: ReactNode }[]; value: T; onPick: (id: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="pointer-events-auto flex flex-wrap justify-center gap-2">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={o.id === value}
          onClick={() => {
            sfx.tap();
            onPick(o.id);
          }}
          className="flex min-h-12 items-center gap-2 rounded-full bg-white/80 px-4 font-bold text-ink shadow-[0_3px_0_rgba(31,47,86,.15)] transition active:translate-y-0.5 aria-pressed:bg-ink aria-pressed:text-white sm:min-h-14 sm:px-5 sm:text-lg"
        >
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  );
}
