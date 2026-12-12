"use client";

import Link from "next/link";
import { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { ArrowRight, FileText, Lock, MessagesSquare, ScanSearch } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { Magnetic } from "@/components/magnetic";
import { Reveal } from "@/components/reveal";
import { SpotlightCard } from "@/components/spotlight-card";
import { Wordmark } from "@/components/logo";

const HEADLINE = [
  { w: "Read" }, { w: "every" }, { w: "paper" }, { w: "closely,", em: true }, { w: "once." },
];

const MARQUEE = ["Grounded in your PDF", "No outside guesses", "Private per paper", "Indexed page by page", "Ask in plain English"];

const STEPS = [
  { n: "01", t: "Upload", d: "Drop in a PDF. It goes straight to private storage, so even large papers are fine." },
  { n: "02", t: "Index", d: "PaperTrail reads it page by page, splits it into passages and embeds them. You watch the progress live." },
  { n: "03", t: "Ask", d: "Each question pulls the ten most relevant passages and answers strictly from them." },
];

function Seal() {
  return (
    <div className="relative grid size-32 place-items-center">
      <svg viewBox="0 0 120 120" className="absolute inset-0 animate-spin-slow text-foreground">
        <defs><path id="c" d="M60 60 m-48 0 a48 48 0 1 1 96 0 a48 48 0 1 1 -96 0" /></defs>
        <text className="fill-current font-mono text-[10.5px] uppercase tracking-[0.28em]">
          <textPath href="#c">grounded · cited · private · grounded · cited · private ·</textPath>
        </text>
      </svg>
      <span className="grid size-14 place-items-center rounded-full bg-signal text-white"><FileText size={20} /></span>
    </div>
  );
}

function ChatMock() {
  return (
    <div className="w-[min(92vw,380px)] rounded-3xl border border-border bg-card p-5 shadow-[var(--shadow-soft)]">
      <div className="mb-4 flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
        <span className="size-2 rounded-full bg-pop" /> attention-is-all-you-need.pdf
      </div>
      <div className="ml-12 rounded-2xl rounded-br-sm bg-foreground px-4 py-2.5 text-sm text-background">
        Why did they drop recurrence?
      </div>
      <p className="mt-3 text-sm leading-relaxed">
        Recurrence forces sequential computation, which blocks parallelism within a training example. Self-attention connects every position in a constant number of steps.
      </p>
      <span className="mt-3 inline-block rounded-full bg-pop px-2.5 py-1 font-mono text-[10px] text-pop-foreground">
        answered from your paper only
      </span>
    </div>
  );
}

export default function LandingPage() {
  const hero = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: hero, offset: ["start start", "end start"] });
  const mockY = useTransform(scrollYProgress, [0, 1], [0, -120]);
  const mockRot = useTransform(scrollYProgress, [0, 1], [-3, 5]);
  const textY = useTransform(scrollYProgress, [0, 1], [0, 80]);
  const fade = useTransform(scrollYProgress, [0, 0.8], [1, 0]);
  const orbY = useTransform(scrollYProgress, [0, 1], [0, 200]);

  return (
    <div className="relative overflow-x-clip">
      <SiteHeader />

      {/* HERO */}
      <section ref={hero} className="relative flex min-h-screen items-center px-6 pb-20 pt-32">
        <motion.div style={{ y: orbY }} aria-hidden="true"
          className="pointer-events-none absolute -right-40 -top-40 size-[640px] animate-drift rounded-full bg-signal opacity-20 blur-[120px] dark:opacity-30" />
        <div className="mx-auto grid w-full max-w-6xl items-center gap-16 lg:grid-cols-[1.25fr_1fr]">
          <motion.div style={{ y: textY, opacity: fade }}>
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2.4 }}
              className="font-mono text-xs uppercase tracking-[0.22em] text-signal">
              Research assistant · for PDFs
            </motion.p>
            <h1 className="mt-5 text-balance text-[clamp(3rem,8.5vw,7rem)] font-normal leading-[0.95]">
              {HEADLINE.map((h, i) => (
                <span key={i} className="mr-[0.22em] inline-block overflow-hidden pb-[0.12em] align-bottom">
                  <motion.span
                    className={`inline-block ${h.em ? "pr-[0.1em] italic text-signal" : ""}`}
                    initial={{ y: "110%" }}
                    animate={{ y: 0 }}
                    transition={{ delay: 2.3 + i * 0.07, duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                  >
                    {h.w}
                  </motion.span>
                </span>
              ))}
            </h1>
            <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 2.9, duration: 0.8 }}
              className="mt-7 max-w-md text-lg leading-relaxed text-muted-foreground">
              Upload a research paper and ask it questions. Every answer comes strictly from the document, never from a guess.
            </motion.p>
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 3.05, duration: 0.8 }}
              className="mt-9 flex flex-wrap items-center gap-4">
              <Magnetic>
                <Link href="/upload" className="group inline-flex h-12 items-center gap-2 rounded-full bg-foreground px-7 text-base font-medium text-background transition hover:bg-signal hover:text-white">
                  Upload a paper <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
                </Link>
              </Magnetic>
              <a href="#how" className="text-sm text-muted-foreground underline-offset-4 transition hover:text-foreground hover:underline">See how it works</a>
            </motion.div>
          </motion.div>

          <motion.div style={{ y: mockY, rotate: mockRot }} className="relative justify-self-center">
            <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 3, duration: 1, ease: [0.22, 1, 0.36, 1] }}>
              <ChatMock />
            </motion.div>
            <div className="absolute -bottom-14 -right-8 hidden sm:block"><Seal /></div>
          </motion.div>
        </div>
      </section>

      {/* MARQUEE */}
      <div className="border-y border-border py-5" aria-hidden="true">
        <div className="flex w-max animate-marquee gap-12 font-display text-3xl italic text-muted-foreground">
          {[...MARQUEE, ...MARQUEE, ...MARQUEE, ...MARQUEE].map((m, i) => (
            <span key={i} className="flex items-center gap-12 whitespace-nowrap">{m}<span className="size-2 rounded-full bg-signal" /></span>
          ))}
        </div>
      </div>

      {/* HOW */}
      <section id="how" className="mx-auto max-w-6xl px-6 py-32">
        <div className="grid gap-16 lg:grid-cols-[1fr_1.4fr]">
          <div className="lg:sticky lg:top-32 lg:self-start">
            <Reveal><p className="font-mono text-xs uppercase tracking-[0.22em] text-signal">How it works</p></Reveal>
            <Reveal delay={0.08}><h2 className="mt-4 text-5xl leading-[1.02] sm:text-6xl">Three steps from <em className="text-signal">PDF</em> to answer.</h2></Reveal>
          </div>
          <ol className="space-y-6">
            {STEPS.map((s) => <Step key={s.n} {...s} />)}
          </ol>
        </div>
      </section>

      {/* FEATURES */}
      <section className="mx-auto max-w-6xl px-6 pb-32">
        <Reveal><h2 className="max-w-2xl text-balance text-5xl leading-[1.02] sm:text-6xl">Built to be trusted with <em className="text-signal">your</em> reading.</h2></Reveal>
        <div className="mt-14 grid gap-5 md:grid-cols-6">
          <Reveal className="md:col-span-4">
            <SpotlightCard className="h-full min-h-60">
              <ScanSearch className="text-signal" />
              <h3 className="mt-10 text-3xl">Strictly grounded</h3>
              <p className="mt-3 max-w-md text-muted-foreground">Answers are drawn from the passages retrieved from your paper. If it isn’t in the document, it isn’t in the answer.</p>
            </SpotlightCard>
          </Reveal>
          <Reveal className="md:col-span-2" delay={0.08}>
            <SpotlightCard className="surface-ink h-full min-h-60 [&_p]:text-[#f1e9dc]/70">
              <Lock className="text-pop" />
              <h3 className="mt-10 text-3xl">Private</h3>
              <p className="mt-3">PDFs sit in a private bucket. Each paper gets its own index.</p>
            </SpotlightCard>
          </Reveal>
          <Reveal className="md:col-span-2">
            <SpotlightCard className="h-full min-h-60">
              <FileText className="text-signal" />
              <h3 className="mt-10 text-3xl">Large PDFs</h3>
              <p className="mt-3 text-muted-foreground">Uploaded straight to storage and processed in small batches.</p>
            </SpotlightCard>
          </Reveal>
          <Reveal className="md:col-span-4" delay={0.08}>
            <SpotlightCard className="h-full min-h-60">
              <MessagesSquare className="text-signal" />
              <h3 className="mt-10 text-3xl">Just ask</h3>
              <p className="mt-3 max-w-md text-muted-foreground">No syntax, no setup. Ask about the method, the results or the limitations, the way you would ask a colleague who has read it.</p>
            </SpotlightCard>
          </Reveal>
        </div>
      </section>

      {/* CTA */}
      <section className="px-6 pb-24">
        <Reveal>
          <div className="relative mx-auto max-w-6xl overflow-hidden surface-ink rounded-[2.5rem] px-8 py-24 text-center">
            <div aria-hidden="true" className="absolute left-1/2 top-0 size-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-signal opacity-60 blur-[110px]" />
            <h2 className="relative text-balance text-5xl leading-[1.02] sm:text-7xl">Your next paper, <em className="text-pop">understood.</em></h2>
            <div className="relative mt-10">
              <Magnetic>
                <Link href="/upload" className="inline-flex h-12 items-center gap-2 rounded-full bg-[#f1e9dc] px-8 text-base font-medium text-[#1c1814] transition hover:bg-signal hover:text-white">
                  Get started <ArrowRight size={18} />
                </Link>
              </Magnetic>
            </div>
          </div>
        </Reveal>
      </section>

      <footer className="mx-auto flex max-w-6xl items-center justify-between px-6 pb-10 text-sm text-muted-foreground">
        <Wordmark /><span className="font-mono text-xs">Answers only from your paper.</span>
      </footer>
    </div>
  );
}

function Step({ n, t, d }: { n: string; t: string; d: string }) {
  const ref = useRef<HTMLLIElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.95", "start 0.45"] });
  const opacity = useTransform(scrollYProgress, [0, 1], [0.25, 1]);
  const x = useTransform(scrollYProgress, [0, 1], [40, 0]);
  return (
    <motion.li ref={ref} style={{ opacity, x }} className="flex gap-6 rounded-3xl border border-border bg-card p-8 shadow-[var(--shadow-soft)]">
      <span className="font-display text-6xl italic leading-none text-signal">{n}</span>
      <div><h3 className="text-3xl">{t}</h3><p className="mt-2 max-w-md text-muted-foreground">{d}</p></div>
    </motion.li>
  );
}
