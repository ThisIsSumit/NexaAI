import { useSyncExternalStore } from "react";

/** The same limit as Tailwind's max-md. */
const PHONE = "(width < 48rem)";

function subscribe(onChange: () => void) {
  const media = window.matchMedia(PHONE);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

export const isPhone = () => window.matchMedia(PHONE).matches;

/** Null until the browser has answered, because the server cannot know. */
export const usePhone = () => useSyncExternalStore<boolean | null>(subscribe, isPhone, () => null);
