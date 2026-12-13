"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import { BRAND_CONFIG } from "@/config/brand";

const TOP_VALUES = [
  { num: "01", word: "LEARN", alignClass: "text-left", delayOffset: 0 },
  { num: "02", word: "EXPLORE", alignClass: "text-right", delayOffset: 1 },
] as const;

const BOTTOM_VALUES = [
  { num: "03", word: "ADAPT", alignClass: "text-left", delayOffset: 2 },
  { num: "04", word: "DEVELOP", alignClass: "text-right", delayOffset: 3 },
] as const;

function subscribeMedia(query: string) {
  return (onStoreChange: () => void) => {
    const mql = window.matchMedia(query);
    mql.addEventListener("change", onStoreChange);
    return () => mql.removeEventListener("change", onStoreChange);
  };
}

export function BrandRevealShowcase() {
  const stageRef = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();
  const [hoverSweepKey, setHoverSweepKey] = useState(0);

  const isFinePointer = useSyncExternalStore(
    subscribeMedia("(pointer: fine)"),
    () => window.matchMedia("(pointer: fine)").matches,
    () => false
  );

  const isDesktopOrTablet = useSyncExternalStore(
    subscribeMedia("(min-width: 768px)"),
    () => window.matchMedia("(min-width: 768px)").matches,
    () => false
  );

  // Guard initial entrance transitions behind hydration so SSR HTML stays crisp
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const id = window.requestAnimationFrame(() => setMounted(true));
    return () => window.cancelAnimationFrame(id);
  }, []);

  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ["start end", "end start"],
  });
  const scrollParallaxY = useTransform(scrollYProgress, [0, 1], [-10, 14]);

  const pointerX = useMotionValue(0.5);
  const pointerY = useMotionValue(0.5);
  const smoothX = useSpring(pointerX, { stiffness: 120, damping: 22 });
  const smoothY = useSpring(pointerY, { stiffness: 120, damping: 22 });

  const rotateY = useTransform(smoothX, [0, 1], [-6, 6]);
  const rotateX = useTransform(smoothY, [0, 1], [5.5, -5.5]);
  const highlightX = useTransform(smoothX, [0, 1], ["-12%", "12%"]);

  const interactive3D = isFinePointer && isDesktopOrTablet && !prefersReduced;
  const ambientFloat = isDesktopOrTablet && !prefersReduced && mounted;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive3D || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    pointerX.set((e.clientX - rect.left) / rect.width);
    pointerY.set((e.clientY - rect.top) / rect.height);
  };

  const handlePointerLeave = () => {
    pointerX.set(0.5);
    pointerY.set(0.5);
  };

  const handlePointerEnter = () => {
    if (interactive3D) {
      setHoverSweepKey((prev) => prev + 1);
    }
  };

  return (
    <div
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onPointerEnter={handlePointerEnter}
      style={{ perspective: interactive3D ? 1150 : undefined }}
      className="relative mx-auto w-full max-w-[340px] select-none sm:max-w-[460px] lg:max-w-[520px]"
    >
      {/* Scroll parallax & CSS 3D depth plane */}
      <motion.div
        style={{
          y: prefersReduced ? 0 : scrollParallaxY,
          rotateX: interactive3D ? rotateX : 0,
          rotateY: interactive3D ? rotateY : 0,
          transformStyle: interactive3D ? "preserve-3d" : undefined,
        }}
        className="relative flex flex-col gap-3 sm:gap-2"
      >
        {/* Step 3 (Top Row): 01 — LEARN (top-left) & 02 — EXPLORE (top-right) */}
        <div
          aria-label="LEAD Brand Values Top"
          style={interactive3D ? { transform: "translateZ(40px)" } : undefined}
          className="pointer-events-none flex w-full items-baseline justify-between gap-4"
        >
          {TOP_VALUES.map((item) => (
            <motion.div
              key={item.num}
              initial={prefersReduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: prefersReduced ? 0 : 0.55,
                delay: prefersReduced ? 0 : 0.62 + item.delayOffset * 0.1,
                ease: [0.22, 1, 0.36, 1],
              }}
              className={item.alignClass}
            >
              <div className="inline-flex items-baseline gap-1.5 border-b border-[var(--rule-hairline)] pb-1 font-mono text-[10px] tracking-[0.14em] uppercase sm:gap-2 sm:text-[11px] sm:tracking-[0.16em] lg:text-xs">
                <span className="font-semibold text-[var(--orange)]">{item.num}</span>
                <span className="text-[var(--concrete)]">—</span>
                <span className="font-semibold text-[var(--ink-carbon)]">{item.word}</span>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Main Circular Exhibition Canvas (Logo + Architectural Guides) */}
        <div className="relative mx-auto aspect-square w-full max-w-[265px] sm:max-w-[385px] lg:max-w-[435px]">
          {/* Step 1: Animated Architectural Guide Lines */}
          <svg
            aria-hidden="true"
            viewBox="0 0 460 460"
            style={interactive3D ? { transform: "translateZ(-16px)" } : undefined}
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            {/* Horizontal & Vertical Hairlines */}
            <motion.line
              x1="20"
              y1="230"
              x2="440"
              y2="230"
              stroke="rgba(21,21,21,0.075)"
              strokeWidth="1"
              initial={prefersReduced ? false : { pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            />
            <motion.line
              x1="230"
              y1="20"
              x2="230"
              y2="440"
              stroke="rgba(21,21,21,0.075)"
              strokeWidth="1"
              initial={prefersReduced ? false : { pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.65, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            />

            {/* Outer Drafting Circle */}
            <motion.circle
              cx="230"
              cy="230"
              r="204"
              fill="none"
              stroke="rgba(21,21,21,0.12)"
              strokeWidth="1"
              initial={prefersReduced ? false : { pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.85, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
            />

            {/* Inner Meridian Accent Circle */}
            <motion.circle
              cx="230"
              cy="230"
              r="176"
              fill="none"
              stroke="rgba(200,59,18,0.22)"
              strokeWidth="1"
              strokeDasharray="4 8"
              initial={prefersReduced ? false : { pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.9, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
            />

            {/* Cardinal Registration Ticks */}
            {[
              [230, 16, 230, 30],
              [230, 430, 230, 444],
              [16, 230, 30, 230],
              [430, 230, 444, 230],
            ].map(([x1, y1, x2, y2], idx) => (
              <motion.line
                key={idx}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="#C83B12"
                strokeWidth="1.5"
                initial={prefersReduced ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.35, delay: 0.3 + idx * 0.05 }}
              />
            ))}
          </svg>

          {/* Soft Grounded Elliptical Ambient Shadow */}
          <motion.div
            aria-hidden="true"
            animate={
              ambientFloat
                ? { scaleX: [1, 0.95, 1], opacity: [0.65, 0.48, 0.65] }
                : undefined
            }
            transition={{ duration: 5.8, repeat: Infinity, ease: "easeInOut" }}
            className="pointer-events-none absolute right-[18%] bottom-[9%] left-[18%] h-5 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(8,24,46,0.16)_0%,rgba(21,21,21,0.06)_48%,transparent_75%)] blur-[2px]"
          />

          {/* Step 2 & 4 & 5: Circular Masked Logo Reveal + Golden Sweep + Gentle Float */}
          <div
            style={interactive3D ? { transform: "translateZ(28px)" } : undefined}
            className="absolute inset-0 flex items-center justify-center p-[14%] sm:p-[15%]"
          >
            <motion.div
              animate={ambientFloat ? { y: [0, -6, 0] } : undefined}
              transition={{ duration: 5.8, repeat: Infinity, ease: "easeInOut" }}
              className="relative w-full"
            >
              <motion.div
                initial={
                  prefersReduced
                    ? false
                    : { clipPath: "circle(0% at 50% 50%)", scale: 0.93, opacity: 0.25 }
                }
                animate={{ clipPath: "circle(90% at 50% 50%)", scale: 1, opacity: 1 }}
                transition={{
                  duration: prefersReduced ? 0 : 0.85,
                  delay: prefersReduced ? 0 : 0.24,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="relative"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={BRAND_CONFIG.logoPath}
                  alt={`${BRAND_CONFIG.clubName} — ${BRAND_CONFIG.clubMotto}`}
                  width={896}
                  height={953}
                  className="h-auto w-full object-contain [filter:drop-shadow(0_16px_26px_rgba(8,24,46,0.14))_drop-shadow(0_4px_10px_rgba(21,21,21,0.08))]"
                />

                {/* Subtle Golden Reflection Sweep masked strictly to the logo artwork */}
                {!prefersReduced && (
                  <motion.div
                    key={hoverSweepKey}
                    aria-hidden="true"
                    style={{
                      WebkitMaskImage: `url(${BRAND_CONFIG.logoPath})`,
                      maskImage: `url(${BRAND_CONFIG.logoPath})`,
                      WebkitMaskSize: "contain",
                      maskSize: "contain",
                      WebkitMaskRepeat: "no-repeat",
                      maskRepeat: "no-repeat",
                      WebkitMaskPosition: "center",
                      maskPosition: "center",
                      x: interactive3D ? highlightX : 0,
                    }}
                    className="pointer-events-none absolute inset-0 overflow-hidden"
                  >
                    <motion.div
                      initial={{ x: "-130%" }}
                      animate={{ x: "145%" }}
                      transition={{
                        duration: 1.35,
                        delay: hoverSweepKey === 0 ? 0.92 : 0.04,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      className="h-full w-full bg-[linear-gradient(112deg,transparent_28%,rgba(228,149,26,0.22)_46%,rgba(255,244,214,0.45)_50%,rgba(228,149,26,0.2)_54%,transparent_72%)]"
                    />
                  </motion.div>
                )}
              </motion.div>
            </motion.div>
          </div>
        </div>

        {/* Step 3 (Bottom Row): 03 — ADAPT (bottom-left) & 04 — DEVELOP (bottom-right) */}
        <div
          aria-label="LEAD Brand Values Bottom"
          style={interactive3D ? { transform: "translateZ(40px)" } : undefined}
          className="pointer-events-none flex w-full items-baseline justify-between gap-4"
        >
          {BOTTOM_VALUES.map((item) => (
            <motion.div
              key={item.num}
              initial={prefersReduced ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: prefersReduced ? 0 : 0.55,
                delay: prefersReduced ? 0 : 0.62 + item.delayOffset * 0.1,
                ease: [0.22, 1, 0.36, 1],
              }}
              className={item.alignClass}
            >
              <div className="inline-flex items-baseline gap-1.5 border-b border-[var(--rule-hairline)] pb-1 font-mono text-[10px] tracking-[0.14em] uppercase sm:gap-2 sm:text-[11px] sm:tracking-[0.16em] lg:text-xs">
                <span className="font-semibold text-[var(--orange)]">{item.num}</span>
                <span className="text-[var(--concrete)]">—</span>
                <span className="font-semibold text-[var(--ink-carbon)]">{item.word}</span>
              </div>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </div>
  );
}
