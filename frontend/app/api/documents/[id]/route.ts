import { errorResponse, forwardToBackend } from "@/lib/server";

// Indexing progress for one document.
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  if (!/^[0-9a-f]{32}$/.test(id)) {
    return errorResponse("Unknown document.", 404);
  }

  return forwardToBackend(`/documents/${id}`);
}
