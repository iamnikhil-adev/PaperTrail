"use client";

import { motion } from "framer-motion";

const LINES = [92, 100, 78, 96, 64, 88, 100, 54];

// A sheet of paper being scanned: a beam sweeps down, lines light up as it passes,
// and spare pages shuffle behind it. Purely decorative, so hidden from screen readers.
export function ProcessingAnimation({ stage, pct }: { stage: number; pct: number }) {
  return (
    <div aria-hidden="true" className="relative mx-auto h-64 w-56">
      {[2, 1].map((i) => (
        <motion.div
          key={i}
          className="absolute inset-0 rounded-2xl border border-border bg-card"
          animate={{ rotate: [0, i % 2 ? 5 : -5, 0], x: [0, i % 2 ? 10 : -10, 0] }}
          transition={{ duration: 3 + i, repeat: Infinity, ease: "easeInOut" }}
          style={{ zIndex: -i }}
        />
      ))}
      <div className="relative h-full overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]">
        <div className="mb-5 h-3 w-1/2 rounded-full bg-foreground/80" />
        <div className="space-y-3">
          {LINES.map((w, i) => (
            <motion.div
              key={i}
              className="h-2 rounded-full"
              style={{
                width: `${w}%`,
                backgroundImage:
                  "linear-gradient(90deg, var(--muted) 0%, var(--signal) 50%, var(--muted) 100%)",
                backgroundSize: "200% 100%",
              }}
              animate={{ backgroundPositionX: ["200%", "-200%"] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: "linear", delay: i * 0.12 }}
            />
          ))}
        </div>
        <div className="absolute inset-x-0 animate-scan">
          <div className="h-px bg-signal shadow-[0_0_24px_6px_var(--signal)]" />
          <div className="h-10 -translate-y-full bg-gradient-to-t from-signal/25 to-transparent" />
        </div>
        <span className="absolute bottom-3 right-4 font-mono text-[11px] tabular-nums text-muted-foreground">
          {stage === 2 && pct > 0 ? `${Math.round(pct)}%` : "···"}
        </span>
      </div>
    </div>
  );
}
