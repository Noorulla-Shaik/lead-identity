"use client";

import React, { useRef, useState, useSyncExternalStore } from "react";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";

interface MemberPortraitProps {
  fullName: string;
  profileImage?: string;
  designation?: string;
  size?: "hero" | "directory";
}

function getInitials(name: string): string {
  const parts = name
    .replace(/^(dr\.|prof\.|mr\.|ms\.|mrs\.)\s+/i, "")
    .trim()
    .split(/\s+/);
  if (parts.length === 0) return "LD";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function subscribeFinePointer(onStoreChange: () => void) {
  const mql = window.matchMedia("(pointer: fine)");
  mql.addEventListener("change", onStoreChange);
  return () => mql.removeEventListener("change", onStoreChange);
}

/**
 * Architectural portrait frame with subtle border, ambient shadow,
 * scroll parallax, and a Bauhaus initials monogram when no photo is provided.
 * Padded cleanly so offset frames never cause horizontal overflow on 320px screens.
 */
export function MemberPortrait({
  fullName,
  profileImage,
  designation,
  size = "hero",
}: MemberPortraitProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();
  const [imgFailed, setImgFailed] = useState(false);

  const isFinePointer = useSyncExternalStore(
    subscribeFinePointer,
    () => window.matchMedia("(pointer: fine)").matches,
    () => false
  );

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start end", "end start"],
  });

  const parallaxY = useTransform(
    scrollYProgress,
    [0, 1],
    size === "hero" ? [-14, 18] : [-6, 8]
  );

  const pointerX = useMotionValue(0.5);
  const pointerY = useMotionValue(0.5);
  const sx = useSpring(pointerX, { stiffness: 150, damping: 24 });
  const sy = useSpring(pointerY, { stiffness: 150, damping: 24 });

  const rotateY = useTransform(sx, [0, 1], [-3.5, 3.5]);
  const rotateX = useTransform(sy, [0, 1], [3.5, -3.5]);

  const interactive = isFinePointer && !prefersReduced && size === "hero";
  const hasPhoto = Boolean(profileImage && profileImage.trim() && !imgFailed);
  const initials = getInitials(fullName);

  const handleMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    pointerX.set((event.clientX - rect.left) / rect.width);
    pointerY.set((event.clientY - rect.top) / rect.height);
  };

  const handleLeave = () => {
    pointerX.set(0.5);
    pointerY.set(0.5);
  };

  return (
    <div
      ref={containerRef}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      style={{ perspective: interactive ? 1100 : undefined }}
      className={`relative select-none ${size === "hero" ? "p-2.5 sm:p-3.5" : ""}`}
    >
      {/* Contained architectural backing plate & corner registration marks */}
      {size === "hero" && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-5 right-0 bottom-0 left-5 border border-[var(--rule-strong)] bg-[var(--bg-cream)]/75"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0.5 left-0.5 h-3.5 w-3.5 border-t-2 border-l-2 border-[var(--orange)]"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-0.5 bottom-0.5 h-3.5 w-3.5 border-r-2 border-b-2 border-[var(--ink-carbon)]"
          />
        </>
      )}

      <motion.div
        initial={prefersReduced ? undefined : { opacity: 0, scale: 0.98 }}
        animate={prefersReduced ? undefined : { opacity: 1, scale: 1 }}
        transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
        style={
          interactive
            ? { rotateX, rotateY, transformStyle: "preserve-3d" }
            : undefined
        }
        className="relative aspect-[4/5] w-full overflow-hidden border border-[var(--rule-strong)] bg-[var(--bg-cream)] shadow-[0_22px_50px_-22px_rgba(21,21,21,0.18)]"
      >
        <motion.div
          style={prefersReduced ? undefined : { y: parallaxY }}
          className="relative -top-[4%] h-[108%] w-full"
        >
          {hasPhoto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={profileImage}
              alt={`Portrait of ${fullName}`}
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover object-top transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
            />
          ) : (
            <div className="relative flex h-full w-full flex-col justify-between bg-[var(--bg-cream)] p-5 sm:p-7">
              <div className="flex items-center justify-between font-mono text-[10px] tracking-[0.18em] text-[var(--ink-muted)] uppercase">
                <span>Portrait Pending</span>
                <span className="text-[var(--orange)]">LEAD</span>
              </div>

              <div className="my-auto flex flex-col items-center justify-center text-center">
                <div className="relative flex items-center justify-center">
                  <span
                    aria-hidden="true"
                    className="absolute h-24 w-24 border border-[var(--rule-strong)] sm:h-32 sm:w-32"
                  />
                  <span className="font-display text-[clamp(2.85rem,7vw,5.25rem)] font-extrabold leading-none tracking-[-0.04em] text-[var(--ink-carbon)]">
                    {initials}
                  </span>
                </div>
                <span className="mt-7 h-0.5 w-9 bg-[var(--orange)]" />
                {size === "hero" && designation && (
                  <span className="mt-3.5 max-w-[210px] font-mono text-[10px] leading-relaxed tracking-[0.12em] text-[var(--ink-muted)] uppercase">
                    {designation}
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 font-mono text-[10px] tracking-[0.14em] text-[var(--ink-muted)] uppercase">
                <span className="truncate">{fullName}</span>
                <span className="shrink-0">4:5</span>
              </div>
            </div>
          )}
        </motion.div>
      </motion.div>
    </div>
  );
}
