"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { LogoMark } from "@/components/logo";

const LETTERS = "PaperTrail".split("");

// Full-screen intro, once per browser session. The inline boot script in layout.tsx
// hides it before paint on repeat visits so there is no flash.
export function Splash() {
  const [open, setOpen] = useState(true);
  const [count, setCount] = useState(0);

  useEffect(() => {
    const root = document.documentElement;
    if (root.dataset.splash === "seen") return; // hidden by CSS before paint
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const total = reduce ? 300 : 2100;
    const start = performance.now();
    document.body.style.overflow = "hidden";
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min((now - start) / total, 1);
      setCount(Math.round((1 - Math.pow(1 - t, 3)) * 100));
      if (t < 1) raf = requestAnimationFrame(tick);
      else {
        sessionStorage.setItem("pt-splash", "1");
        setOpen(false);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      document.body.style.overflow = "";
    };
  }, []);

  useEffect(() => {
    if (!open) document.body.style.overflow = "";
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="splash"
          role="status"
          aria-label="Loading PaperTrail"
          className="splash fixed inset-0 z-[100] flex flex-col items-center justify-center bg-background"
          exit={{ clipPath: "inset(0 0 100% 0)" }}
          transition={{ duration: 0.9, ease: [0.76, 0, 0.24, 1] }}
        >
          <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.7, ease: "easeOut" }}>
            <LogoMark className="size-14" />
          </motion.div>

          <h1 className="mt-8 flex overflow-hidden font-display text-6xl leading-none tracking-tight sm:text-7xl" aria-hidden="true">
            {LETTERS.map((l, i) => (
              <motion.span
                key={i}
                initial={{ y: "110%" }}
                animate={{ y: 0 }}
                transition={{ delay: 0.25 + i * 0.05, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                className={i >= 5 ? "italic text-signal" : ""}
              >
                {l}
              </motion.span>
            ))}
          </h1>

          <div className="mt-10 h-px w-56 overflow-hidden bg-border">
            <motion.div className="h-full origin-left bg-signal" style={{ scaleX: count / 100 }} />
          </div>
          <p className="mt-3 font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground tabular-nums">
            {String(count).padStart(3, "0")}
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
