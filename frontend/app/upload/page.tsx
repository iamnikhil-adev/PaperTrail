"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UploadCloud } from "lucide-react";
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

  return (
    <div className="h-screen flex items-center justify-center bg-gradient-to-br from-slate-950 to-slate-900 px-4">

      <Card className="p-10 flex flex-col gap-4 items-center shadow-xl max-w-md w-full">

        <UploadCloud size={40} />

        <p className="text-sm text-slate-400">
          Upload Research Paper to Start Chatting
        </p>

        <Input
          type="file"
          accept="application/pdf,.pdf"
          disabled={busy}
          onChange={(e) => {
            setFile(e.target.files?.[0] || null);
            setError("");
          }}
        />

        <Button onClick={handleUpload} disabled={!file || busy}>
          {busy ? "Working..." : "Upload Paper"}
        </Button>

        {busy && (
          <p role="status" className="text-sm text-slate-400">
            {progress}
          </p>
        )}

        {error && (
          <p role="alert" className="text-sm text-red-400 text-center">
            {error}
          </p>
        )}

      </Card>
    </div>
  );
}
