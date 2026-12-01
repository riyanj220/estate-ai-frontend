import "client-only";
import type { components } from "@/api/schema";
import { getApi } from "../http/api";
import { withCsrf } from "../http/csrf";
import { readErrorBody, withTimeout } from "../forms/forms";
import { failureMessage, thrownMessage } from "../http/request-errors";

/** The account's own support requests (Story 10.9). The backend decides every rule. */
export type SupportRequest = components["schemas"]["SupportRequest"];
export type SupportCategory = SupportRequest["category"];

export const SUPPORT_CATEGORIES: Record<SupportCategory, string> = {
  account: "My account",
  decision: "Contest a decision",
  technical: "A technical problem",
  other: "Something else",
};

export type Loaded = { kind: "ok"; requests: SupportRequest[] } | { kind: "gone" } | { kind: "forbidden" } | { kind: "failed"; message?: string };
export type Sent =
  | { kind: "ok"; request: SupportRequest }
  | { kind: "invalid"; code: string }
  | { kind: "gone" }
  | { kind: "forbidden" }
  | { kind: "failed"; message: string };

export async function fetchSupportRequests(): Promise<Loaded> {
  try {
    const api = await getApi();
    const { data, response } = await withTimeout((signal) => api.GET("/api/v1/me/support-requests", { cache: "no-store", signal }));
    if (response.ok && Array.isArray(data?.results)) return { kind: "ok", requests: data.results };
    if (response.status === 401) return { kind: "gone" };
    if (response.status === 403) return { kind: "forbidden" };
    return { kind: "failed", message: response.status === 429 ? failureMessage(429, response.headers.get("Retry-After")) : undefined };
  } catch (error) {
    return { kind: "failed", message: thrownMessage(error) };
  }
}

export async function sendSupportRequest(category: SupportCategory, message: string): Promise<Sent> {
  try {
    const api = await getApi();
    const { data, error, response } = await withCsrf((csrf) =>
      withTimeout((signal) => api.POST("/api/v1/me/support-requests", { body: { category, message }, headers: { "X-CSRFToken": csrf }, cache: "no-store", signal })),
    );
    if (response.ok && data) return { kind: "ok", request: data };
    const code = response.status === 400 ? readErrorBody(error)?.fields?.message?.[0] : undefined;
    if (code) return { kind: "invalid", code };
    if (response.status === 401) return { kind: "gone" };
    if (response.status === 403) return { kind: "forbidden" };
    return { kind: "failed", message: failureMessage(response.status, response.headers.get("Retry-After")) };
  } catch (error) {
    return { kind: "failed", message: thrownMessage(error) };
  }
}

/** Who is looking: the account that wrote, or the platform's administrators. Each has its own address on the server. */
export type SupportSide = "me" | "admin";
export type SupportMessage = components["schemas"]["SupportMessage"];

/** Fired on `window` when a request was seen, so the lists read their unread counts again. */
export const SUPPORT_SEEN = "estate:support-seen";

export type Thread = { kind: "ok"; messages: SupportMessage[] } | { kind: "gone" } | { kind: "missing" } | { kind: "failed"; message?: string };

const PATHS = {
  me: { messages: "/api/v1/me/support-requests/{request_id}/messages", seen: "/api/v1/me/support-requests/{request_id}/seen" },
  admin: { messages: "/api/v1/admin/support-requests/{request_id}/messages", seen: "/api/v1/admin/support-requests/{request_id}/seen" },
} as const;

export async function fetchSupportThread(side: SupportSide, id: string): Promise<Thread> {
  try {
    const api = await getApi();
    const { data, response } = await withTimeout((signal) => api.GET(PATHS[side].messages, { params: { path: { request_id: id } }, cache: "no-store", signal }));
    if (response.ok && Array.isArray(data?.messages)) return { kind: "ok", messages: data.messages };
    if (response.status === 401) return { kind: "gone" };
    if (response.status === 403 || response.status === 404) return { kind: "missing" };
    return { kind: "failed", message: response.status === 429 ? failureMessage(429, response.headers.get("Retry-After")) : undefined };
  } catch (error) {
    return { kind: "failed", message: thrownMessage(error) };
  }
}

/** `key` is the client message id: the same key for a retry never sends twice. */
export async function sendSupportReply(side: SupportSide, id: string, body: string, key: string): Promise<{ kind: "ok" } | { kind: "gone" } | { kind: "failed"; message: string }> {
  try {
    const api = await getApi();
    const { response } = await withCsrf((csrf) =>
      withTimeout((signal) =>
        api.POST(PATHS[side].messages, {
          params: { path: { request_id: id }, header: { "Idempotency-Key": key } },
          headers: { "X-CSRFToken": csrf },
          body: { body },
          signal,
        }),
      ),
    );
    if (response.ok) return { kind: "ok" };
    if (response.status === 401) return { kind: "gone" };
    if (response.status === 409) return { kind: "failed", message: "This request is closed." };
    return { kind: "failed", message: failureMessage(response.status, response.headers.get("Retry-After")) };
  } catch (error) {
    return { kind: "failed", message: thrownMessage(error) };
  }
}

export async function markSupportSeen(side: SupportSide, id: string, seq: number): Promise<boolean> {
  try {
    const api = await getApi();
    const { response } = await withCsrf((csrf) =>
      withTimeout((signal) => api.POST(PATHS[side].seen, { params: { path: { request_id: id } }, headers: { "X-CSRFToken": csrf }, body: { seq }, signal })),
    );
    if (response.ok) window.dispatchEvent(new Event(SUPPORT_SEEN));
    return response.ok;
  } catch {
    return false;
  }
}
