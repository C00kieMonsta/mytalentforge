import type {
  Brand, Deal, DealInput, DealUpdate, DraftKind, ProfileInput, Workspace,
} from "@talentforge/types";
import type { Session } from "../auth/session";
import { apiUrl } from "../config";

export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message);
  }
}

export function api(session: Session) {
  async function request<T>(path: string, options: { method?: string; body?: unknown; signal?: AbortSignal } = {}) {
    const { method = "GET", body, signal } = options;
    const token = await session.getToken();
    const timeout = AbortSignal.timeout(35_000);
    let response: Response;
    try {
      response = await fetch(`${apiUrl}${path}`, {
        method,
        headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      });
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new ApiError("Could not reach TalentForge. Check your connection and try again.", 0);
    }
    if (!response.ok) {
      const data: { message?: string; code?: string } = await response.json().catch(() => ({}));
      throw new ApiError(data.message || "TalentForge could not complete the request.", response.status, data.code);
    }
    return await response.json() as T;
  }

  return {
    workspace: (signal?: AbortSignal) => request<Workspace>("/workspace", { signal }),
    profile: (body: ProfileInput) => request<ProfileInput>("/profile", { method: "PUT", body }),
    notes: (id: string, notes: string) => request<Brand>(`/brands/${id}/notes`, { method: "PATCH", body: { notes } }),
    analyze: (body: DealInput) => request<Deal>("/deals/analyze", { method: "POST", body }),
    deal: (id: string, signal?: AbortSignal) => request<Deal>(`/deals/${id}`, { signal }),
    updateDeal: (id: string, body: DealUpdate) => request<Deal>(`/deals/${id}`, { method: "PATCH", body }),
    draft: (id: string, kind: DraftKind, signal?: AbortSignal) => request<{ text: string }>(`/deals/${id}/drafts/${kind}`, { signal }),
    checkout: () => request<{ url: string }>("/billing/checkout", { method: "POST" }),
    portal: () => request<{ url: string }>("/billing/portal", { method: "POST" }),
    billing: (action: "refresh" | "local") => request<Workspace["billing"]>(`/billing/${action}`, { method: "POST" }),
  };
}

export const workspaceKey = (uid: string) => ["workspace", uid] as const;
export const dealKey = (uid: string, id: string) => ["deal", uid, id] as const;
export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Try again.";
}
