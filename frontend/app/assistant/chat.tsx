"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { motion } from "framer-motion";
import { Send, Upload } from "lucide-react";
import { requestJson } from "@/lib/api";

type Message = { role: "user" | "assistant" | "error"; content: string };

const BUBBLE_STYLES: Record<Message["role"], string> = {
  user: "bg-blue-600 text-white",
  assistant: "bg-slate-800 text-slate-100",
  error: "bg-red-950 text-red-300",
};

// Three bouncing dots shown while the assistant is preparing its answer.
function ReplyingIndicator() {
  return (
    <motion.div
      role="status"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex justify-start"
    >
      <div className="flex items-center gap-3 px-4 py-3 rounded-2xl shadow bg-slate-800">
        <span className="flex gap-1" aria-hidden="true">
          {[0, 150, 300].map((delay) => (
            <span
              key={delay}
              className="size-2 rounded-full bg-blue-400 animate-bounce motion-reduce:animate-none"
              style={{ animationDelay: `${delay}ms` }}
            />
          ))}
        </span>
        <span className="text-sm text-slate-400">Assistant is replying...</span>
      </div>
    </motion.div>
  );
}

export default function Chat({ documentId }: { documentId: string | null }) {
  const router = useRouter();

  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);

  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const handleAsk = async () => {
    const asked = question.trim();
    if (!asked || loading || !documentId) return;

    setMessages((prev) => [...prev, { role: "user", content: asked }]);
    setQuestion("");
    setLoading(true);

    let reply: Message;

    try {
      const data = await requestJson<{ answer: string }>("/api/chat", {
        question: asked,
        documentId,
      });
      reply = { role: "assistant", content: data.answer };
    } catch (error) {
      reply = {
        role: "error",
        content:
          error instanceof Error ? error.message : "Something went wrong.",
      };
    }

    setMessages((prev) => [...prev, reply]);
    setLoading(false);
  };

  // 🔥 ENTER KEY SUPPORT
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleAsk();
    }
  };

  return (
    <div className="h-screen flex flex-col bg-linear-to-br from-slate-950 to-slate-900">
      {/* Header */}
      {/* Three columns keep the button centred. The right one stays empty. */}
      <div className="p-4 border-b bg-slate-900 shadow-sm grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
        <h1 className="text-lg font-semibold truncate">
          📄 <span className="hidden sm:inline">PaperTrail</span>
        </h1>

        {/* Upload New Document */}
        <Button variant="outline" onClick={() => router.push("/upload")}>
          <Upload size={16} className="mr-2" />
          New Document
        </Button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {messages.length === 0 && (
          <p className="text-center text-slate-400">
            {documentId
              ? "Let's research..."
              : "No document selected. Upload one with New Document."}
          </p>
        )}

        {messages.map((msg, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`flex ${
              msg.role === "user" ? "justify-end" : "justify-start"
            }`}
          >
            <div
              className={`max-w-lg px-4 py-2 rounded-2xl shadow whitespace-pre-wrap break-words ${BUBBLE_STYLES[msg.role]}`}
            >
              {msg.content}
            </div>
          </motion.div>
        ))}

        {loading && <ReplyingIndicator />}

        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="p-4 border-t bg-slate-900 flex gap-2">
        <Input
          placeholder="What's on your mind?"
          value={question}
          disabled={!documentId}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={handleKeyDown} // 🔥 ENTER
        />

        <Button
          onClick={handleAsk}
          disabled={loading || !documentId}
          aria-label="Send question"
        >
          <Send size={16} />
        </Button>
      </div>
    </div>
  );
}
