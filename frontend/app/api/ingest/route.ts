import { errorResponse, forwardToBackend, storageBucket } from "@/lib/server";

const UPLOAD_PATH = /^[0-9a-f-]{36}\/[A-Za-z0-9_-]+\.pdf$/;

// Starts indexing an uploaded file.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const path = body?.path;

  if (typeof path !== "string" || !UPLOAD_PATH.test(path)) {
    return errorResponse("Unknown upload.", 400);
  }

  const bucket = storageBucket();
  if (!bucket) {
    return errorResponse("File storage is not configured on the server.", 500);
  }

  // A temporary link, so the bucket can stay private.
  const { data, error } = await bucket.createSignedUrl(path, 60 * 60);

  if (error) {
    console.error("Could not create a download link", error);
    return errorResponse("The uploaded file was not found in storage.", 502);
  }

  return forwardToBackend("/ingest", { pdf_url: data.signedUrl });
}
