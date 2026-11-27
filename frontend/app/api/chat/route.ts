import { errorResponse, forwardToBackend } from "@/lib/server";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const question = body?.question;
  const documentId = body?.documentId;

  if (typeof question !== "string" || !question.trim()) {
    return errorResponse("Please type a question.", 400);
  }

  if (typeof documentId !== "string") {
    return errorResponse("Upload a document first.", 400);
  }

  return forwardToBackend("/chat", { question, document_id: documentId });
}
