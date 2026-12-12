"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Check, FileText, Loader2, UploadCloud, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProcessingAnimation } from "@/components/processing-animation";
import { SiteHeader } from "@/components/site-header";
import { cn } from "@/lib/utils";
import { ApiError, requestJson } from "@/lib/api";

type DocumentStatus = {
  status: "processing" | "ready" | "failed";
  pages_done: number;
  total_pages: number;
  error?: string;
};

const POLL_MS = 1500;
const MAX_POLL_FAILURES = 5;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function uploadToStorage(uploadUrl: string, file: File) {
  const res = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": "application/pdf" },
    body: file,
  });

  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(
      `Upload failed: ${data?.message || `storage returned HTTP ${res.status}`}`,
    );
  }
}

async function waitUntilIndexed(
  documentId: string,
  onProgress: (message: string) => void,
) {
  let failures = 0;

  while (true) {
    await sleep(POLL_MS);
    let document: DocumentStatus;

    try {
      document = await requestJson<DocumentStatus>(
        `/api/documents/${documentId}`,
      );
      failures = 0;
    } catch (error) {
      const gone = error instanceof ApiError && error.status === 404;
      if (gone || ++failures >= MAX_POLL_FAILURES) throw error;
      continue;
    }

    if (document.status === "ready") return;
    if (document.status === "failed") throw new Error(document.error);

    if (document.total_pages) {
      onProgress(
        `Reading page ${document.pages_done} of ${document.total_pages}...`,
      );
    }
  }
}

export default function UploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState("");
  const [drag, setDrag] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const busy = progress !== "";

  const handleUpload = async () => {
    if (!file || busy) return;

    setError("");
    setProgress("Uploading...");

    try {
      const { path, uploadUrl } = await requestJson<{
        path: string;
        uploadUrl: string;
      }>("/api/upload", { fileName: file.name });

      await uploadToStorage(uploadUrl, file);

      setProgress("Preparing your paper...");
      const { document_id } = await requestJson<{ document_id: string }>(
        "/api/ingest",
        { path },
      );

      await waitUntilIndexed(document_id, setProgress);

      // After upload → Go to chat page
      router.push(`/assistant?doc=${document_id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setProgress("");
    }
  };

  const pick = (f: File | undefined | null) => {
    if (!f) return;
    if (f.type !== "application/pdf" && !f.name.toLowerCase().endsWith(".pdf")) {
      setError("Please choose a PDF file.");
      return;
    }
    setFile(f);
    setError("");
  };

  const stage = !busy ? -1 : progress.startsWith("Uploading") ? 0 : progress.startsWith("Preparing") ? 1 : 2;
  const STAGES = ["Upload", "Prepare", "Read"];
  const pages = progress.match(/page (\d+) of (\d+)/);
  const pct = pages ? (Number(pages[1]) / Number(pages[2])) * 100 : 0;

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 pb-10 pt-28">
      <SiteHeader cta={false} />
      <div aria-hidden="true" className="pointer-events-none absolute -left-32 top-10 size-[480px] animate-drift rounded-full bg-signal opacity-15 blur-[120px] dark:opacity-25" />

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
        className="relative w-full max-w-xl"
      >
        <p className="font-mono text-xs uppercase tracking-[0.22em] text-signal">Step one</p>
        <h1 className="mt-3 text-5xl leading-[1.02] sm:text-6xl">Bring us a <em className="text-signal">paper.</em></h1>
        <p className="mt-4 text-muted-foreground">Upload a PDF to start asking it questions.</p>

        {busy ? (
          <div className="mt-8 rounded-[2rem] border border-border bg-card/70 py-8 shadow-[var(--shadow-soft)] backdrop-blur">
            <ProcessingAnimation stage={stage} pct={pct} />
            <p className="mt-6 text-center font-display text-2xl">{["Uploading", "Preparing", "Reading"][stage]}<span className="animate-blink">…</span></p>
          </div>
        ) : (
        <label
          onDragOver={(e) => { e.preventDefault(); if (!busy) setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); if (!busy) pick(e.dataTransfer.files?.[0]); }}
          className={cn(
            "mt-8 flex cursor-pointer flex-col items-center gap-3 rounded-[2rem] border border-dashed bg-card/70 p-10 text-center shadow-[var(--shadow-soft)] backdrop-blur transition-all duration-300",
            drag ? "scale-[1.02] border-signal bg-signal/5" : "border-input hover:border-signal",
            busy && "pointer-events-none opacity-60",
          )}
        >
          <input
            type="file"
            accept="application/pdf,.pdf"
            disabled={busy}
            className="sr-only"
            onChange={(e) => pick(e.target.files?.[0])}
          />
          <AnimatePresence mode="wait" initial={false}>
            {file ? (
              <motion.div key="f" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-3">
                <span className="grid size-12 place-items-center rounded-2xl bg-foreground text-background"><FileText size={20} /></span>
                <span className="max-w-[16rem] truncate text-left">
                  <span className="block truncate font-medium">{file.name}</span>
                  <span className="font-mono text-xs text-muted-foreground">{(file.size / 1024 / 1024).toFixed(2)} MB</span>
                </span>
                {!busy && (
                  <button type="button" aria-label="Remove file" onClick={(e) => { e.preventDefault(); setFile(null); }}
                    className="grid size-8 place-items-center rounded-full border border-border text-muted-foreground hover:text-signal">
                    <X size={14} />
                  </button>
                )}
              </motion.div>
            ) : (
              <motion.div key="e" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center gap-3">
                <span className="grid size-14 place-items-center rounded-full border border-border bg-background text-signal"><UploadCloud size={22} /></span>
                <span className="font-display text-2xl">Drop a PDF here</span>
                <span className="text-sm text-muted-foreground">or click to browse</span>
              </motion.div>
            )}
          </AnimatePresence>
        </label>
        )}

        <Button size="lg" className="mt-6 w-full" onClick={handleUpload} disabled={!file || busy}>
          {busy ? <><Loader2 className="animate-spin" /> Working…</> : "Upload paper"}
        </Button>

        <AnimatePresence>
          {busy && (
            <motion.div role="status" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
              <ol className="mt-8 flex items-center gap-3">
                {STAGES.map((s, i) => (
                  <li key={s} className="flex flex-1 items-center gap-3">
                    <span className={cn("grid size-7 shrink-0 place-items-center rounded-full border font-mono text-xs transition-colors",
                      i < stage ? "border-signal bg-signal text-white" : i === stage ? "border-signal text-signal" : "border-border text-muted-foreground")}>
                      {i < stage ? <Check size={14} /> : i + 1}
                    </span>
                    <span className={cn("text-sm", i === stage ? "text-foreground" : "text-muted-foreground")}>{s}</span>
                    {i < STAGES.length - 1 && <span className="h-px flex-1 bg-border" />}
                  </li>
                ))}
              </ol>
              <p className="mt-4 text-sm text-muted-foreground">{progress}</p>
              {pages && (
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-border">
                  <motion.div className="h-full rounded-full bg-signal" animate={{ width: `${pct}%` }} transition={{ ease: "easeOut" }} />
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {error && <p role="alert" className="mt-5 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>}
      </motion.div>
    </div>
  );
}
