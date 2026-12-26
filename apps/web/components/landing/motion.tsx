"use client";

import { LazyMotion, MotionConfig } from "motion/react";
import * as m from "motion/react-m";
import type { ReactNode } from "react";
import { cx } from "../ui/cx";
import { whenReady } from "./when-ready";

const loadFeatures = () =>
  whenReady()
    .then(() => import("./motion-features"))
    .then((module) => module.default);

/** Loads Framer Motion once the page is ready for it. Under reduced motion only fades remain. */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={loadFeatures} strict>
      <MotionConfig reducedMotion="user" transition={{ duration: 0.18, ease: "easeOut" }}>
        {children}
      </MotionConfig>
    </LazyMotion>
  );
}

const variants = {
  glow: "bg-accent font-semibold text-white",
  outline: "border border-border font-medium text-text",
  solid: "border border-border bg-selected font-medium text-text",
};

interface ButtonLinkProps {
  href: string;
  variant: keyof typeof variants;
  className?: string;
  children: ReactNode;
}

export function ButtonLink({ href, variant, className, children }: ButtonLinkProps) {
  return (
    <m.a
      href={href}
      whileHover={{ scale: 1.03 }}
      whileTap={{ scale: 0.97 }}
      className={cx(
        "relative isolate inline-flex shrink-0 items-center justify-center",
        variants[variant],
        className,
      )}
    >
      {variant === "glow" && (
        // The shadow itself never changes. Only its opacity does, which is cheap to animate.
        <span
          aria-hidden="true"
          className="absolute inset-0 -z-10 animate-glow rounded-[inherit] opacity-40 shadow-[0_6px_36px_var(--accent)]"
        />
      )}
      {children}
    </m.a>
  );
}

/** Lifts a card slightly while the pointer is over it. */
export function Lift({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <m.div whileHover={{ y: -4 }} className={className}>
      {children}
    </m.div>
  );
}
