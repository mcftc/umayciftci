"use client";

import { Check, Copy as CopyIcon } from "lucide-react";
import { useState } from "react";

export function Copy({ text, label, done }: { text: string; label: string; done: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      }}
      className="flex min-h-11 items-center gap-2 rounded-full bg-sky px-4 text-base font-bold"
    >
      {copied ? <Check className="size-5" /> : <CopyIcon className="size-5" />}
      <span aria-live="polite">{copied ? done : label}</span>
    </button>
  );
}
