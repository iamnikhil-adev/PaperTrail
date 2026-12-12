"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, Plus } from "lucide-react";
import { requestJson } from "@/lib/api";
import { Wordmark } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "@/lib/utils";

type Message = { role: "user" | "assistant" | "error"; content: string };

const BUBBLE_STYLES: Record<Message["role"], string> = {
  user: "bg-foreground text-background rounded-br-md",
  assistant: "bg-card border border-border rounded-bl-md shadow-[var(--shadow-soft)]",
  error: "border border-destructive/30 bg-destructive/10 text-destructive rounded-bl-md",
};

const SUGGESTIONS = [
  "Summarize this paper in five sentences",
  "What problem does it solve?",
  "What are the main results?",
  "What are the limitations?",
];

// Three bouncing dots shown while the assistant is preparing its answer.
function ReplyingIndicator() {
  return (
    <motion.div role="status" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex justify-start">
      <div className="flex items-center gap-3 rounded-3xl rounded-bl-md border border-border bg-card px-5 py-3.5">
        <span className="flex gap-1" aria-hidden="true">
          {[0, 150, 300].map((delay) => (
            <span key={delay} className="size-2 animate-bounce rounded-full bg-signal motion-reduce:animate-none" style={{ animationDelay: `${delay}ms` }} />
          ))}
        </span>
        <span className="text-sm text-muted-foreground">Assistant is replying...</span>
      </div>
    </motion.div>
  );
}

export default function Chat({ documentId }: { documentId: string | null }) {
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);

  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const ask = async (text: string) => {
    const asked = text.trim();
    if (!asked || loading || !documentId) return;

    setMessages((prev) => [...prev, { role: "user", content: asked }]);
    setQuestion("");
    setLoading(true);

    let reply: Message;

    try {
      const data = await requestJson<{ answer: string }>("/api/chat", { question: asked, documentId });
      reply = { role: "assistant", content: data.answer };
    } catch (error) {
      reply = { role: "error", content: error instanceof Error ? error.message : "Something went wrong." };
    }

    setMessages((prev) => [...prev, reply]);
    setLoading(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      ask(question);
    }
  };

  const empty = messages.length === 0;

  return (
    <div className="relative flex h-screen flex-col overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute -right-40 -top-40 size-[520px] animate-drift rounded-full bg-signal opacity-10 blur-[120px] dark:opacity-20" />

      <header className="relative z-10 flex items-center justify-between border-b border-border bg-background/70 px-5 py-3 backdrop-blur-xl">
        <Link href="/" aria-label="PaperTrail home"><Wordmark /></Link>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link href="/upload" className="inline-flex h-9 items-center gap-1.5 rounded-full border border-input bg-card/60 px-4 text-sm font-medium transition hover:border-signal hover:text-signal">
            <Plus size={15} /> New document
          </Link>
        </div>
      </header>

      <div className="scrollbar-thin relative flex-1 overflow-y-auto px-5 py-8">
        <div className="mx-auto flex max-w-2xl flex-col gap-4">
          {empty && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1, duration: 0.7 }} className="pt-[10vh] text-center">
              <h1 className="text-balance text-5xl leading-[1.05] sm:text-6xl">
                {documentId ? <>What would you like to <em className="text-signal">know?</em></> : <>No paper <em className="text-signal">selected.</em></>}
              </h1>
              <p className="mt-4 text-muted-foreground">
                {documentId ? "Answers come only from your document." : "Upload one with New document."}
              </p>
              {documentId && (
                <div className="mt-8 flex flex-wrap justify-center gap-2">
                  {SUGGESTIONS.map((s, i) => (
                    <motion.button
                      key={s}
                      type="button"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.3 + i * 0.07 }}
                      onClick={() => ask(s)}
                      className="rounded-full border border-border bg-card/70 px-4 py-2 text-sm transition hover:-translate-y-0.5 hover:border-signal hover:text-signal"
                    >
                      {s}
                    </motion.button>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          <AnimatePresence initial={false}>
            {messages.map((msg, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 14, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                className={cn("flex", msg.role === "user" ? "justify-end" : "justify-start")}
              >
                <div className={cn("max-w-[85%] whitespace-pre-wrap break-words rounded-3xl px-5 py-3 leading-relaxed", BUBBLE_STYLES[msg.role])}>
                  {msg.content}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          {loading && <ReplyingIndicator />}
          <div ref={bottomRef} />
        </div>
      </div>

      <div className="relative z-10 px-5 pb-6 pt-2">
        <div className="mx-auto flex max-w-2xl items-center gap-2 rounded-full border border-input bg-card/80 p-1.5 pl-5 shadow-[var(--shadow-soft)] backdrop-blur-xl transition focus-within:border-signal focus-within:ring-4 focus-within:ring-signal/15">
          <input
            placeholder="Ask a question…"
            aria-label="Your question"
            value={question}
            disabled={!documentId}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={handleKeyDown}
            className="h-10 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground disabled:opacity-50"
          />
          <button
            type="button"
            onClick={() => ask(question)}
            disabled={loading || !documentId || !question.trim()}
            aria-label="Send question"
            className="grid size-10 place-items-center rounded-full bg-foreground text-background transition hover:bg-signal hover:text-white disabled:opacity-30 disabled:hover:bg-foreground disabled:hover:text-background"
          >
            <ArrowUp size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
