export class RequestError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Calls the API and turns every failure into a message that can be shown. Status 0 means offline. */
export async function api<T>(path: string, method = "GET", body?: unknown, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    const isForm = body instanceof FormData;
    response = await fetch(path, {
      method,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
      headers: body === undefined || isForm ? undefined : { "Content-Type": "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
      ...init,
    });
  } catch {
    throw new RequestError(0, "Could not reach the server. Check your connection.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new RequestError(response.status, data?.error ?? "Something went wrong. Please try again.");
  return data as T;
}

export const messageOf = (error: unknown) =>
  error instanceof RequestError ? error.message : "Something went wrong. Please try again.";
