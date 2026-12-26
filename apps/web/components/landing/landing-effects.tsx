"use client";

import { useEffect } from "react";
import { whenReady } from "./when-ready";

/** Starts the scroll effects once the page is ready for them. Until then the page is complete but still. */
export function LandingEffects() {
  useEffect(() => {
    let stop: (() => void) | undefined;
    let left = false;
    void whenReady()
      .then(() => {
        if (!left) document.documentElement.dataset.awake = "";
        return import("./effects");
      })
      .then(({ startEffects }) => {
        if (!left) stop = startEffects();
      });
    return () => {
      left = true;
      delete document.documentElement.dataset.awake;
      stop?.();
    };
  }, []);
  return null;
}
