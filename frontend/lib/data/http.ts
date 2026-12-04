import type { z, ZodTypeAny } from "zod";
import { readSession, writeSession } from "@/lib/session";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8765";

/** Window event fired when a request can't reach the gateway at all (network error, not an HTTP error). */
export const BACKEND_UNREACHABLE = "qp-backend-unreachable";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/**
 * fetch + auth header + schema check. 401 clears the session (the token
 * expired or was rejected); 503 is the gateway's circuit-breaker fallback.
 */
export async function request<S extends ZodTypeAny>(
  path: string,
  schema: S,
  init: RequestInit & { auth?: boolean } = {},
): Promise<z.output<S>> {
  const { auth = true, headers, ...rest } = init;
  const session = auth ? readSession() : null;

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...rest,
      headers: {
        "Content-Type": "application/json",
        ...(session ? { Authorization: `Bearer ${session.token}` } : {}),
        ...headers,
      },
    });
  } catch {
    // Lets BackendNotice offer demo mode
    window.dispatchEvent(new Event(BACKEND_UNREACHABLE));
    throw new ApiError(0, "Can't reach the server. Is the API gateway running?");
  }

  if (res.status === 401 && auth) {
    writeSession(null);
    throw new ApiError(401, "Your session has ended. Please sign in again.");
  }
  if (res.status === 503) {
    throw new ApiError(503, "A service is warming up. Try again in a few seconds.");
  }

  const text = await res.text();
  const body = text ? safeJson(text) : null;

  if (!res.ok) {
    const message =
      (body && typeof body === "object" && ("error" in body || "message" in body)
        ? String((body as Record<string, unknown>).error ?? (body as Record<string, unknown>).message)
        : typeof body === "string" && body) || `Request failed (${res.status})`;
    throw new ApiError(res.status, message);
  }

  return schema.parse(body);
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
