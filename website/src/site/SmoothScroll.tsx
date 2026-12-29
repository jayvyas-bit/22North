"use client";
import { useEffect } from "react";
import Lenis from "lenis";
import "./smooth.css";

/**
 * Inertial wheel scrolling, the soft glide luxury sites use: each wheel tick eases towards its target instead of jumping. Mouse wheels and trackpads only; touch keeps the phone's own native scrolling, which is already as smooth as it gets.
 * Stays out of the way when it should:
 *  - reduced motion: not started at all
 *  - a menu, sign-in popup or drawer that locks the page (body overflow hidden): paused until it closes
 *  - any inner scroll area (cart list, drawers): the wheel scrolls that, not the page
 *  - a mostly-sideways swipe (trackpads always add a little vertical): left to the browser so side-scrolling areas work
 *  - a wheel something else already took (the product page turns it into sideways story scrolling and calls preventDefault): Lenis skips it
 */
export default function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const inScroller = (node: HTMLElement) => {
      for (let el: HTMLElement | null = node; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
        if (el.hasAttribute("data-lenis-prevent")) return true;
        const oy = getComputedStyle(el).overflowY;
        if ((oy === "auto" || oy === "scroll") && el.scrollHeight > el.clientHeight + 1) return true;
      }
      return false;
    };
    const lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1, smoothWheel: true, syncTouch: false, autoRaf: true, anchors: false, prevent: inScroller, virtualScroll: ({ event, deltaX, deltaY }) => !event.defaultPrevented && Math.abs(deltaX) <= Math.abs(deltaY) });
    const sync = () => { if (document.body.style.overflow === "hidden") lenis.stop(); else lenis.start(); };
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(document.body, { attributes: true, attributeFilter: ["style"] });
    return () => { mo.disconnect(); lenis.destroy(); };
  }, []);
  return null;
}
