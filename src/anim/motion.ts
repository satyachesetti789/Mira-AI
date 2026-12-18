/* ------------------------------------------------------------------ */
/*  Motion engine — Lenis smooth scroll + GSAP / ScrollTrigger          */
/*  (Webflow-style premium motion layer for the marketing site)         */
/* ------------------------------------------------------------------ */

import { useEffect, useLayoutEffect, type RefObject } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger);

let lenis: Lenis | null = null;
let rafFn: ((time: number) => void) | null = null;
let anchorHandler: ((e: MouseEvent) => void) | null = null;

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function getLenis(): Lenis | null {
  return lenis;
}

/** Smooth scrolling driven by Lenis, fed into GSAP's ticker + ScrollTrigger. */
export function startSmoothScroll() {
  if (lenis || prefersReducedMotion()) return;

  const instance = new Lenis({
    duration: 1.15,
    easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
    touchMultiplier: 1.6,
  });
  lenis = instance;

  instance.on("scroll", ScrollTrigger.update);
  rafFn = (time: number) => instance.raf(time * 1000);
  gsap.ticker.add(rafFn);
  gsap.ticker.lagSmoothing(0);

  // Lenis-powered anchor scrolling (offset for the fixed nav)
  anchorHandler = (e: MouseEvent) => {
    const target = e.target as HTMLElement | null;
    const anchor = target?.closest?.('a[href^="#"]') as HTMLAnchorElement | null;
    if (!anchor) return;
    const hash = anchor.getAttribute("href");
    if (!hash || hash === "#" || hash.length < 2) return;
    const el = document.querySelector(hash);
    if (!el) return;
    e.preventDefault();
    instance.scrollTo(el as HTMLElement, { offset: -76, duration: 1.5 });
  };
  document.addEventListener("click", anchorHandler);
}

export function stopSmoothScroll() {
  if (anchorHandler) {
    document.removeEventListener("click", anchorHandler);
    anchorHandler = null;
  }
  if (rafFn) {
    gsap.ticker.remove(rafFn);
    rafFn = null;
  }
  if (lenis) {
    lenis.destroy();
    lenis = null;
  }
}

/** Mount smooth scroll while the marketing site is on screen. */
export function useSmoothScroll(active: boolean) {
  useEffect(() => {
    if (!active) return;
    startSmoothScroll();
    const t = window.setTimeout(() => ScrollTrigger.refresh(), 400);
    const refresh = () => ScrollTrigger.refresh();
    document.fonts?.ready.then(refresh).catch(() => undefined);
    return () => {
      window.clearTimeout(t);
      stopSmoothScroll();
    };
  }, [active]);
}

/**
 * Run a GSAP timeline/animation inside an element scope.
 * Everything created in `setup` is reverted on unmount (StrictMode-safe).
 */
export function useGsap(
  setup: () => void,
  scope: RefObject<HTMLElement | null>,
  deps: unknown[] = []
) {
  useLayoutEffect(() => {
    if (prefersReducedMotion()) return;
    const el = scope.current;
    if (!el) return;
    const ctx = gsap.context(setup, el);
    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/** Animated number counter — starts when the element scrolls into view. */
export function countUp(
  el: HTMLElement,
  to: number,
  opts: { duration?: number; delay?: number; trigger?: Element } = {}
) {
  const decimals = Number.isInteger(to) ? 0 : 1;
  const obj = { v: 0 };
  el.textContent = (0).toFixed(decimals);
  return gsap.to(obj, {
    v: to,
    duration: opts.duration ?? 1.6,
    delay: opts.delay ?? 0,
    ease: "power2.out",
    scrollTrigger: opts.trigger
      ? { trigger: opts.trigger, start: "top 88%", once: true }
      : undefined,
    onUpdate: () => {
      el.textContent = obj.v.toFixed(decimals);
    },
  });
}

export { gsap, ScrollTrigger };
