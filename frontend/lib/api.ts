// Browser-side helper: fetch JSON and turn every failure into a readable Error.
export async function requestJson<T>(url: string, body?: unknown): Promise<T> {
  let res: Response;

  try {
    res = await fetch(url, {
      method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    throw new ApiError("Network error. Check your connection and try again.", 0);
  }

  const data = await res.json().catch(() => null);

  if (!res.ok || !data) {
    throw new ApiError(
      data?.error || `Request failed (HTTP ${res.status}).`,
      res.status,
    );
  }

  return data as T;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
