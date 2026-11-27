// Helpers for the API routes. Server only: this reads the Supabase service key.
import { createClient } from "@supabase/supabase-js";

export const BUCKET = "pdfs";

const BACKEND_URL = (process.env.BACKEND_URL || "http://127.0.0.1:8000").replace(
  /\/+$/,
  "",
);

export function errorResponse(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

export function storageBucket() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    console.error("SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is not set");
    return null;
  }

  return createClient(url, key, {
    auth: { persistSession: false },
  }).storage.from(BUCKET);
}

// Call the FastAPI backend and pass its answer (or its error) to the browser.
export async function forwardToBackend(path: string, body?: unknown) {
  try {
    const res = await fetch(`${BACKEND_URL}${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": process.env.BACKEND_API_KEY || "",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      // A sleeping free-tier server can take a minute to wake up.
      signal: AbortSignal.timeout(180_000),
    });

    const data = await res.json();

    if (!res.ok) {
      const message =
        typeof data.detail === "string"
          ? data.detail
          : "The backend rejected the request.";
      return errorResponse(message, res.status);
    }

    return Response.json(data, { status: res.status });
  } catch (error) {
    console.error(`Backend request to ${path} failed`, error);
    return errorResponse(
      "Cannot reach the backend. Check that it is running and try again.",
      502,
    );
  }
}
