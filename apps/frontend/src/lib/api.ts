// -----------------------------------------------------------------------------
// Central API client. Consolidates the backend calls that were previously inlined
// across UserDisplay/ShowAll/Auth/etc. Base URL = NEXT_PUBLIC_DOMAIN (trailing
// slash required; routes are appended as `api/...`). All requests send the JWT
// cookie via credentials:'include'.
// -----------------------------------------------------------------------------

import { pollTaskResult, type PollOptions } from "./pollTask";

function base(): string {
  const d = process.env.NEXT_PUBLIC_DOMAIN || "http://localhost:8000/";
  return d.endsWith("/") ? d : d + "/";
}

function url(path: string): string {
  return base() + (path.startsWith("api/") ? path : `api/${path}`);
}

async function req(path: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url(path), { credentials: "include", ...init });
  return res;
}

async function json<T = any>(path: string, init?: RequestInit): Promise<T> {
  const res = await req(path, init);
  if (!res.ok) throw new Error(`${path} -> HTTP ${res.status}`);
  return res.json() as Promise<T>;
}

function form(fields: Record<string, string>): string {
  return Object.entries(fields)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join("&");
}

export const api = {
  base,
  url,

  // ---- auth ----
  async login(username: string, password: string) {
    const res = await req("api/login", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form({ username, password }),
    });
    if (!res.ok) throw new Error(`login failed: HTTP ${res.status}`);
    return res.json().catch(() => ({}));
  },
  async register(email: string, password: string) {
    // Backend /api/register expects a JSON body { email, password }.
    const res = await req("api/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) throw new Error(`register failed: HTTP ${res.status}`);
    return res.json().catch(() => ({}));
  },
  logout() {
    return req("api/logout", { method: "POST" });
  },
  // "authed" = backend confirmed the session; "unauthed" = backend up but no/invalid
  // session (-> go to login); "offline" = backend unreachable (-> demo mode so the
  // UI is still viewable without a running backend).
  async me(): Promise<"authed" | "unauthed" | "offline"> {
    try {
      const res = await req("api/auth/me");
      return res.ok ? "authed" : "unauthed";
    } catch {
      return "offline";
    }
  },

  // ---- upload / process / predict ----
  async uploadNifti(file: File, patientName = "", scanDate = "") {
    const fd = new FormData();
    fd.append("nifti", file);
    const q = form({ patient_name: patientName, scan_date: scanDate });
    const res = await req(`api/scanner/displayrooms/upload-nifti?${q}`, {
      method: "POST",
      body: fd,
    });
    if (!res.ok) throw new Error(`upload failed: HTTP ${res.status}`);
    return res.json().catch(() => ({}));
  },
  async processNifti(patientName = "", scanDate = "") {
    const q = form({ patient_name: patientName, scan_date: scanDate });
    return json<{ task_id: string }>(`api/scanner/displayrooms/process-nifti?${q}`);
  },
  async predict(fileType: string) {
    return json<{ task_id: string }>(`api/predict/${fileType.toLowerCase()}`, {
      method: "POST",
    });
  },
  pollTask(taskId: string, opts?: PollOptions) {
    return pollTaskResult(taskId, opts);
  },

  getNiftiUrl(fileType: string) {
    return url(`api/scanner/displayrooms/get-nifti?file_type=${encodeURIComponent(fileType)}`);
  },

  // ---- delete ----
  deleteAll() {
    return req("api/delete-temporary-files", { method: "DELETE" });
  },
  deleteFile(prefix: string) {
    return req(`api/delete-file?prefix=${encodeURIComponent(prefix)}`, {
      method: "DELETE",
    });
  },

  // ---- admin / workspace history ----
  adminTables() {
    return json<string[]>("api/admin/tables");
  },
  adminTable(name: string, params: Record<string, string> = {}) {
    const q = form(params);
    return json<any>(`api/admin/table/${name}${q ? "?" + q : ""}`);
  },
  adminAnalytics() {
    return json<any>("api/admin/analytics");
  },
};

export type Api = typeof api;
