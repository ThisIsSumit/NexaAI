"use client";

import { useEffect, useState } from "react";

const TICK_MS = 35;
/** Long backlogs are cleared in about this many ticks, so the text never falls far behind. */
const CATCH_UP_TICKS = 12;

/** The end of the next few words after `from`. */
export function nextStop(text: string, from: number) {
  const words = [...text.slice(from).matchAll(/\s*\S+/g)];
  const word = words[Math.max(1, Math.ceil(words.length / CATCH_UP_TICKS)) - 1];
  return word ? from + word.index + word[0].length : text.length;
}

/** Shows text word by word, because the model sends it in larger pieces. */
export function useReveal(text: string, live: boolean) {
  const [shown, setShown] = useState(live ? 0 : text.length);
  const behind = shown < text.length;

  useEffect(() => {
    if (!behind) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(text.length);
      return;
    }
    const timer = setTimeout(() => setShown((from) => nextStop(text, from)), TICK_MS);
    return () => clearTimeout(timer);
  }, [behind, shown, text]);

  return { shown: text.slice(0, shown), behind };
}
