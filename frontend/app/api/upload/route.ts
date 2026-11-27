import { errorResponse, storageBucket } from "@/lib/server";

// Returns a one-time link so the browser can upload straight to Supabase.
// The file never passes through this server, so its size limits do not apply.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const fileName = body?.fileName;

  if (typeof fileName !== "string" || !/\.pdf$/i.test(fileName)) {
    return errorResponse("Please choose a PDF file.", 400);
  }

  const bucket = storageBucket();
  if (!bucket) {
    return errorResponse("File storage is not configured on the server.", 500);
  }

  // Storage keys cannot contain every character a file name can.
  const safeName =
    fileName
      .slice(0, -4)
      .replace(/[^A-Za-z0-9_-]+/g, "_")
      .slice(0, 80) || "paper";
  const path = `${crypto.randomUUID()}/${safeName}.pdf`;

  const { data, error } = await bucket.createSignedUploadUrl(path);

  if (error) {
    console.error("Could not create an upload link", error);
    return errorResponse(
      "File storage refused the upload. Check the Supabase settings.",
      502,
    );
  }

  return Response.json({ path, uploadUrl: data.signedUrl });
}
